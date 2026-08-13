"""忧愈 YOUYU 后端入口：FastAPI + WebSocket 聊天。"""
import json
from contextlib import asynccontextmanager

from fastapi import FastAPI, Header, Request, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from . import auth, proactive, safety, tools
from .config import settings
from .emotion import engine as emotion
from .llm import create_provider
from .memory import engine as memory
from .rag import retriever as rag
from .rag import zsk_retriever
from .storage import db

provider = create_provider(settings.llm_provider)


@asynccontextmanager
async def lifespan(app: FastAPI):
    db.init_db()
    yield


app = FastAPI(title="忧愈 YOUYU", lifespan=lifespan)

# 开发期放开本地前端跨域（3000=展示站 3002=App 7100=预览）+ 线上正式域名
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://localhost:3002",
        "http://localhost:7100",
        "http://127.0.0.1:3000",
        "http://127.0.0.1:3002",
        "http://127.0.0.1:7100",
        "https://www.youyuerd.cn",
        "https://youyuerd.cn",
        "https://admin.youyuerd.cn",
    ],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health():
    return {"status": "ok", "llm_provider": provider.name}


# ==================== 安全防护（对齐安全基线文档）====================

@app.middleware("http")
async def security_headers(request: Request, call_next):
    """给所有响应补上安全头：防 MIME 嗅探 / 点击劫持 / 引用泄露。"""
    resp = await call_next(request)
    resp.headers["X-Content-Type-Options"] = "nosniff"
    resp.headers["X-Frame-Options"] = "DENY"
    resp.headers["Referrer-Policy"] = "no-referrer"
    return resp


def _require_admin(request: Request, x_admin_token: str | None = Header(None)) -> dict | None:
    """管理台鉴权：设了 ADMIN_TOKEN 就校验请求头；没设则只放行本机访问。
    通过返回 None，拒绝返回错误 dict。"""
    if settings.admin_token:
        if x_admin_token and hmac_compare(x_admin_token, settings.admin_token):
            return None
        return {"error": "无管理权限"}
    host = request.client.host if request.client else ""
    if host in ("127.0.0.1", "::1", "localhost"):
        return None
    return {"error": "管理接口仅允许本机访问，或配置 ADMIN_TOKEN 后携带 X-Admin-Token 请求头"}


def hmac_compare(a: str, b: str) -> bool:
    import hmac as _hmac
    return _hmac.compare_digest(a.encode(), b.encode())


# ==================== 注册登录（多用户系统）====================


def _current_user(authorization: str | None) -> dict | None:
    """从 Authorization: Bearer <token> 解析当前用户，未登录返回 None。"""
    if not authorization or not authorization.startswith("Bearer "):
        return None
    return db.user_by_token(authorization[7:])


class AuthBody(BaseModel):
    username: str
    password: str
    role: str = "player"
    invite_code: str = ""


def _auth_payload(user: dict) -> dict:
    return {"token": db.create_token(user["id"]), "user": {k: user[k] for k in ("id", "username", "role", "role_label")}}


@app.post("/api/auth/register")
def register(body: AuthBody):
    """注册：用户名 + 密码 + 身份 + 邀请码（内测邀请制，无码不注册）。"""
    username = body.username.strip()
    if not (2 <= len(username) <= 20):
        return {"error": "用户名需要 2-20 个字符"}
    if len(body.password) < 4:
        return {"error": "密码至少 4 位"}
    if body.role not in db.USER_ROLES:
        return {"error": "未知身份"}
    if not body.invite_code.strip():
        return {"error": "需要邀请码才能加入哦"}
    pass_hash, salt = auth.hash_password(body.password)
    result = db.register_with_invite(username, pass_hash, salt, body.role, body.invite_code)
    if isinstance(result, str):
        return {"error": result}
    return _auth_payload(result)


@app.post("/api/auth/login")
def login(body: AuthBody):
    row = db.get_user_by_name(body.username.strip())
    if not row or not auth.verify_password(body.password, row["salt"], row["pass_hash"]):
        return {"error": "用户名或密码不对"}
    return _auth_payload(db.get_user(row["id"]))


@app.post("/api/auth/logout")
def logout(authorization: str | None = Header(None)):
    if authorization and authorization.startswith("Bearer "):
        db.delete_token(authorization[7:])
    return {"ok": True}


@app.get("/api/auth/me")
def auth_me(authorization: str | None = Header(None)):
    user = _current_user(authorization)
    return {"user": user} if user else {"error": "未登录"}


@app.get("/api/users")
def users_list(request: Request, x_admin_token: str | None = Header(None)):
    """用户列表（操作端管理台用：含会话数与活跃时间）。"""
    deny = _require_admin(request, x_admin_token)
    if deny:
        return deny
    return db.list_users()


# ==================== 邀请码管理（操作端，走管理锁）====================


class InviteCreateBody(BaseModel):
    count: int = 1
    note: str = ""


@app.post("/api/admin/invites")
def admin_create_invites(body: InviteCreateBody, request: Request, x_admin_token: str | None = Header(None)):
    """生成邀请码：可批量（1-100 个），可备注用途（如"给XX公会"）。"""
    deny = _require_admin(request, x_admin_token)
    if deny:
        return deny
    codes = db.create_invites(body.count, body.note.strip()[:50])
    return {"codes": codes, "count": len(codes)}


@app.get("/api/admin/invites")
def admin_list_invites(request: Request, x_admin_token: str | None = Header(None)):
    """邀请码列表：谁生成的、给谁用、用没用、谁用的。"""
    deny = _require_admin(request, x_admin_token)
    if deny:
        return deny
    return db.list_invites()


@app.get("/api/admin/users/{uid}")
def admin_user_detail(uid: str, request: Request, x_admin_token: str | None = Header(None)):
    """操作端管理台：单个用户完整资料——等级经验、身边人档案、已结关系。"""
    deny = _require_admin(request, x_admin_token)
    if deny:
        return deny
    user = db.get_user(uid)
    if not user:
        return {"error": "用户不存在"}
    rels = db.relations_for(uid)
    with_session = next((u for u in db.list_users() if u["id"] == uid), None)
    return {
        "user": user,
        "session_count": with_session["session_count"] if with_session else 0,
        "growth": db.growth_snapshot(uid),
        "personas": db.list_personas(uid),
        "bonds": [
            {"type_label": r["type_label"], "other": (r["other"] or {}).get("username", "?")}
            for r in rels["bonds"]
        ],
    }


@app.get("/api/admin/users/{uid}/personas/{pid}")
def admin_persona_detail(uid: str, pid: str, request: Request, x_admin_token: str | None = Header(None)):
    """操作端管理台：查看某用户某条人物档案的完整画像。"""
    deny = _require_admin(request, x_admin_token)
    if deny:
        return deny
    p = db.get_persona(pid, uid)
    return p or {"error": "档案不存在"}


@app.get("/api/sessions")
def sessions(request: Request, authorization: str | None = Header(None), x_admin_token: str | None = Header(None)):
    """登录用户只看自己的会话；管理台（管理员）可看全部。陌生访客一律拒绝。"""
    user = _current_user(authorization)
    if user:
        return db.list_sessions(user_id=user["id"])
    deny = _require_admin(request, x_admin_token)
    if deny:
        return deny
    return db.list_sessions()


@app.post("/api/sessions")
def new_session(authorization: str | None = Header(None)):
    """新建会话：登录用户自动绑定 user_id 与身份（身份决定知识库范围）。"""
    user = _current_user(authorization)
    return db.create_session(user_id=user["id"] if user else None, role=user["role"] if user else None)


@app.get("/api/sessions/{session_id}/messages")
def session_messages(session_id: str):
    return db.get_messages(session_id)


@app.delete("/api/sessions/{session_id}")
def remove_session(session_id: str):
    db.delete_session(session_id)
    return {"ok": True}


# ==================== 知识库 ====================


@app.get("/api/knowledge/modules")
def knowledge_modules():
    return db.KNOWLEDGE_MODULES


@app.get("/api/knowledge")
def knowledge_list(
    module: str | None = None,
    tag: str | None = None,
    q: str | None = None,
    audience: str | None = None,
):
    return db.list_knowledge(module=module, tag=tag, q=q, audience=audience)


class KnowledgeCreate(BaseModel):
    module: str
    content: str
    title: str = ""
    tags: list[str] = []
    audience: str = "all"


@app.post("/api/knowledge")
def knowledge_create(body: KnowledgeCreate):
    if not body.content.strip():
        return {"error": "内容不能为空"}
    try:
        return db.add_knowledge(body.module, body.content, body.title, body.tags, body.audience)
    except ValueError as exc:
        return {"error": str(exc)}


@app.delete("/api/knowledge/{kid}")
def knowledge_delete(kid: str):
    db.delete_knowledge(kid)
    return {"ok": True}


@app.get("/api/knowledge/tags")
def knowledge_tags():
    return db.list_tags()


@app.get("/api/knowledge/stats")
def knowledge_stats():
    return db.knowledge_stats()


@app.get("/api/knowledge/{kid}/related")
async def knowledge_related(kid: str):
    """C3 关联推荐：与指定条目最相似的其他条目。"""
    return await rag.related(kid)


# ==================== 三层记忆（D2-1）====================


@app.get("/api/memories")
def memory_list():
    """事实记忆列表（记忆页可见、可删，不做黑盒）。"""
    return db.list_memories()


@app.delete("/api/memories/{mid}")
def memory_delete(mid: str):
    db.delete_memory(mid)
    return {"ok": True}


@app.get("/api/summaries")
def summary_list():
    """全部会话摘要（记忆页展示）。"""
    return db.list_summaries()


# 摘要更新策略：会话满 15 条消息起，每新增 10 条刷新一次
_SUMMARY_MIN_MSGS = 15
_SUMMARY_REFRESH_EVERY = 10


async def _after_reply(session_id: str, user_content: str, user_id: str | None = None) -> None:
    """回复完成后：抽取事实记忆 + 按需更新会话摘要。"""
    try:
        for fact in await memory.extract_facts(user_content, provider):
            db.add_memory(fact, session_id, user_id)

        cnt = db.message_count(session_id)
        existing = db.get_summary(session_id)
        if cnt >= _SUMMARY_MIN_MSGS and (
            existing is None or cnt - existing["msg_count"] >= _SUMMARY_REFRESH_EVERY
        ):
            text = await memory.summarize(db.get_messages(session_id, limit=100), provider)
            if text:
                db.upsert_summary(session_id, text, cnt)
    except Exception:
        pass  # 记忆失败不影响聊天主流程


# ==================== 情感状态机（D2-2）====================


@app.get("/api/companion/state")
def companion_state():
    """当前心情/好感度（含时间衰减结算）。"""
    return emotion.get_state()


# ==================== 主动陪伴（D3）====================


@app.get("/api/proactive/nudges")
def proactive_nudges():
    """主动关怀：久未上线问候 / 深夜提醒 / 长聊提醒，按优先级排序。"""
    return proactive.nudges()


@app.websocket("/ws/chat/{session_id}")
async def chat_ws(websocket: WebSocket, session_id: str):
    """聊天 WebSocket：收 {"content": "..."}，推 {"delta": ...} 流，结束推 {"done": true}。"""
    await websocket.accept()
    # 会话归属：身份决定知识库范围，user_id 决定记忆隔离（未绑定=操作端匿名会话）
    sess = db.get_session(session_id)
    sess_role = sess.get("role") if sess else None
    sess_uid = sess.get("user_id") if sess else None
    try:
        while True:
            payload = json.loads(await websocket.receive_text())
            content = (payload.get("content") or "").strip()
            if not content:
                continue

            db.add_message(session_id, "user", content)
            if sess_uid:
                db.add_xp(sess_uid, db.XP_CHAT)  # 成长系统：每条聊天 +2 XP

            # E2 安全守护：命中危机信号 → 先发守护卡片（含求助资源），并让 AI 切换守护语气
            crisis = safety.detect_crisis(content)
            if crisis:
                await websocket.send_text(
                    json.dumps({"safety": True, "text": safety.SAFETY_REPLY}, ensure_ascii=False)
                )

            history = [
                {"role": m["role"], "content": m["content"]}
                for m in db.get_messages(session_id, limit=20)
            ]

            # D2-1 三层记忆注入：事实记忆（按用户隔离检索）+ 会话摘要 → system 消息
            memories = await memory.retrieve_memories(content, top_k=3, user_id=sess_uid)
            if memories:
                history.insert(0, {
                    "role": "system",
                    "content": "你记得的关于用户的事实（回答时自然运用，不要逐条背诵）："
                    + "；".join(m["fact"] for m in memories),
                })
            summary_row = db.get_summary(session_id)
            if summary_row:
                history.insert(0, {
                    "role": "system",
                    "content": "本次对话此前的内容摘要：" + summary_row["summary"],
                })

            # D2-2 情感状态注入：当前心情/好感度决定语气
            history.insert(0, {"role": "system", "content": emotion.tone_prompt(emotion.get_state())})

            # E2 危机语境：守护语气优先级最高，覆盖常规情绪语气
            if crisis:
                history.insert(0, {"role": "system", "content": safety.SAFETY_TONE})

            # C2 RAG：优先真实知识库（D:\zsk\rag 向量库），故障时回退旧 SQLite 库
            context = await zsk_retriever.retrieve(content, top_k=3, role=sess_role)
            if context is None:
                context = await rag.retrieve(content, top_k=3, role=sess_role)

            full = ""
            try:
                async for delta in provider.chat_stream(history, context=context):
                    full += delta
                    await websocket.send_text(json.dumps({"delta": delta}, ensure_ascii=False))
            except Exception as exc:  # 提供商出错时把原因推给前端
                await websocket.send_text(json.dumps({"error": str(exc)}, ensure_ascii=False))
                continue

            db.add_message(session_id, "assistant", full)
            if context:
                citations = [
                    {"id": c["id"], "title": c["title"], "module": c["module"]} for c in context
                ]
                await websocket.send_text(json.dumps({"citations": citations}, ensure_ascii=False))
            await websocket.send_text(json.dumps({"done": True, "state": emotion.on_chat_turn()}, ensure_ascii=False))
            await _after_reply(session_id, content, sess_uid)  # D2-1：事实抽取 + 摘要更新
    except WebSocketDisconnect:
        pass


# ---------- 用户端 AI 工具：答疑回应台 + 人物蒸馏器 ----------


class RespondBody(BaseModel):
    question: str
    background: str = ""
    goal: str = ""
    depth: str = "标准"
    tone: str = "自然手打感"


class DistillBody(BaseModel):
    text: str
    target: str = ""  # 只蒸馏谁（记录里有多个人时指定对方名字）
    impression: str = ""  # 使用者对这个人的主观感受（辅助蒸馏）


@app.post("/api/tools/respond")
async def tools_respond(body: RespondBody, authorization: str | None = Header(None)):
    """答疑回应台：对方说的话 → 可直接发送的回复 + 判断依据。"""
    if not body.question.strip():
        return {"error": "先把对方说的话贴上来看看"}
    user = _current_user(authorization)
    if user:
        db.add_xp(user["id"], db.XP_RESPOND)  # 成长系统：回应台 +5 XP
    try:
        return await tools.respond(provider, body.question, body.background, body.goal, body.depth, body.tone)
    except Exception:
        return {"error": "AI 服务刚才走神了，再点一次试试"}


@app.post("/api/tools/distill")
async def tools_distill(body: DistillBody, authorization: str | None = Header(None)):
    """人物蒸馏器：聊天记录 → 画像 / 高频词 / 应答策略。"""
    if len(body.text.strip()) < 50:
        return {"error": "聊天记录太短啦，多贴一点（至少几十句）效果更好"}
    user = _current_user(authorization)
    if user:
        db.add_xp(user["id"], db.XP_DISTILL)  # 成长系统：蒸馏器 +8 XP
    try:
        return await tools.distill(provider, body.text, body.target, body.impression)
    except Exception:
        return {"error": "AI 服务刚才走神了，再点一次试试"}


# ---------- 用户成长 + 社交系统 ----------


@app.get("/api/growth/me")
def growth_me(authorization: str | None = Header(None)):
    """我的成长快照：等级 / 经验条 / 身份（如「玩家 Lv.8」）。"""
    user = _current_user(authorization)
    if not user:
        return {"error": "未登录"}
    snap = db.growth_snapshot(user["id"])
    rels = db.relations_for(user["id"])
    snap["bonds_count"] = len(rels["bonds"])
    snap["pending_incoming"] = len(rels["incoming"])
    return snap


@app.get("/api/users/search")
def users_search(q: str = "", authorization: str | None = Header(None)):
    """按用户名找人（社交页用），排除自己。"""
    user = _current_user(authorization)
    if not user:
        return {"error": "未登录"}
    if not q.strip():
        return []
    return db.search_users(q, user["id"])


class RelationBody(BaseModel):
    to_username: str
    type: str  # mentor / lover / bestie / friend


@app.post("/api/relations")
def relations_create(body: RelationBody, authorization: str | None = Header(None)):
    """发起拜师/绑关系申请，对方同意后生效。"""
    user = _current_user(authorization)
    if not user:
        return {"error": "未登录"}
    return db.create_relation(user["id"], body.to_username, body.type)


@app.get("/api/relations/me")
def relations_me(authorization: str | None = Header(None)):
    """我的关系：待处理申请 / 我发出的 / 已结成的。"""
    user = _current_user(authorization)
    if not user:
        return {"error": "未登录"}
    return db.relations_for(user["id"])


@app.post("/api/relations/{rid}/accept")
def relations_accept(rid: str, authorization: str | None = Header(None)):
    user = _current_user(authorization)
    if not user:
        return {"error": "未登录"}
    return db.respond_relation(rid, user["id"], accept=True)


@app.post("/api/relations/{rid}/decline")
def relations_decline(rid: str, authorization: str | None = Header(None)):
    user = _current_user(authorization)
    if not user:
        return {"error": "未登录"}
    return db.respond_relation(rid, user["id"], accept=False)


@app.post("/api/relations/{rid}/remove")
def relations_remove(rid: str, authorization: str | None = Header(None)):
    """解除关系或撤回申请。"""
    user = _current_user(authorization)
    if not user:
        return {"error": "未登录"}
    return db.delete_relation(rid, user["id"])


# ---------- 人物档案（蒸馏结果的持久化与关系网） ----------


class PersonaSaveBody(BaseModel):
    name: str
    data: dict  # 蒸馏结果完整 JSON


@app.post("/api/personas")
async def personas_save(body: PersonaSaveBody, authorization: str | None = Header(None)):
    """存入人物档案：同名自动用 AI 合并新旧画像（新记录补充新切面）。"""
    user = _current_user(authorization)
    if not user:
        return {"error": "未登录"}
    name = body.name.strip()
    if not name:
        return {"error": "先给这个人起个名字"}
    data = body.data
    old = db.get_persona_profile(user["id"], name)
    if old is not None:
        try:
            data = await tools.merge_persona(provider, old, data)  # AI 合并：保留两面性
        except Exception:
            pass  # 合并失败就用新切面覆盖，不让存档失败
    result = db.save_persona(user["id"], name, data)
    db.add_xp(user["id"], 5)  # 存档 +5 XP
    return result


@app.get("/api/personas")
def personas_list(authorization: str | None = Header(None)):
    """我身边的人：卡片列表（含评分，供排行榜用）。"""
    user = _current_user(authorization)
    if not user:
        return {"error": "未登录"}
    return db.list_personas(user["id"])


@app.get("/api/personas/advice")
async def personas_advice(authorization: str | None = Header(None)):
    """好兄弟建议：基于整个关系网的掏心窝子话。"""
    user = _current_user(authorization)
    if not user:
        return {"error": "未登录"}
    people = db.list_personas(user["id"])
    if not people:
        return {"error": "还没有人物档案，先去蒸馏器存几个人"}
    try:
        return await tools.advice(provider, people)
    except Exception:
        return {"error": "AI 服务刚才走神了，再点一次试试"}


@app.get("/api/personas/{pid}")
def personas_detail(pid: str, authorization: str | None = Header(None)):
    user = _current_user(authorization)
    if not user:
        return {"error": "未登录"}
    p = db.get_persona(pid, user["id"])
    return p or {"error": "档案不存在"}


@app.post("/api/personas/{pid}/delete")
def personas_delete(pid: str, authorization: str | None = Header(None)):
    user = _current_user(authorization)
    if not user:
        return {"error": "未登录"}
    return db.delete_persona(pid, user["id"])
