"""SQLite 存储层：会话与消息的持久化。零依赖（标准库 sqlite3），本地优先。"""
import sqlite3
import time
import uuid
from pathlib import Path

from ..config import settings

_SCHEMA = """
CREATE TABLE IF NOT EXISTS sessions (
    id         TEXT PRIMARY KEY,
    title      TEXT NOT NULL DEFAULT '新对话',
    created_at REAL NOT NULL,
    updated_at REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS messages (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    role       TEXT NOT NULL,
    content    TEXT NOT NULL,
    created_at REAL NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_messages_session ON messages(session_id, id);
CREATE TABLE IF NOT EXISTS knowledge (
    id         TEXT PRIMARY KEY,
    module     TEXT NOT NULL,
    title      TEXT NOT NULL,
    content    TEXT NOT NULL,
    tags       TEXT NOT NULL DEFAULT '',
    created_at REAL NOT NULL,
    updated_at REAL NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_knowledge_module ON knowledge(module, created_at);
CREATE TABLE IF NOT EXISTS session_summaries (
    session_id TEXT PRIMARY KEY REFERENCES sessions(id) ON DELETE CASCADE,
    summary    TEXT NOT NULL,
    msg_count  INTEGER NOT NULL,
    updated_at REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS memories (
    id         TEXT PRIMARY KEY,
    fact       TEXT NOT NULL UNIQUE,
    source     TEXT NOT NULL,
    created_at REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS companion_state (
    id         INTEGER PRIMARY KEY CHECK (id = 1),
    mood       REAL NOT NULL DEFAULT 0,
    affinity   REAL NOT NULL DEFAULT 0,
    updated_at REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS users (
    id          TEXT PRIMARY KEY,
    username    TEXT NOT NULL UNIQUE,
    pass_hash   TEXT NOT NULL,
    salt        TEXT NOT NULL,
    role        TEXT NOT NULL DEFAULT 'player',
    created_at  REAL NOT NULL,
    last_active REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS tokens (
    token      TEXT PRIMARY KEY,
    user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS relations (
    id           TEXT PRIMARY KEY,
    from_id      TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    to_id        TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type         TEXT NOT NULL,
    status       TEXT NOT NULL DEFAULT 'pending',
    created_at   REAL NOT NULL,
    responded_at REAL
);
CREATE INDEX IF NOT EXISTS idx_relations_users ON relations(from_id, to_id, status);
"""

# 老库迁移：逐列检查，缺啥补啥（新库建表后也会过一遍，天然幂等）
_MIGRATIONS = [
    ("sessions", "user_id", "ALTER TABLE sessions ADD COLUMN user_id TEXT"),
    ("sessions", "role", "ALTER TABLE sessions ADD COLUMN role TEXT"),
    ("knowledge", "audience", "ALTER TABLE knowledge ADD COLUMN audience TEXT NOT NULL DEFAULT 'all'"),
    ("memories", "user_id", "ALTER TABLE memories ADD COLUMN user_id TEXT"),
    ("users", "xp", "ALTER TABLE users ADD COLUMN xp INTEGER NOT NULL DEFAULT 0"),
]

# 用户身份（用户端进门三选一）
USER_ROLES = ["player", "streamer", "manager"]
ROLE_LABELS = {"player": "玩家", "streamer": "主播", "manager": "管理"}
# 知识条目面向人群：all=所有人可看，其余按身份过滤
KNOWLEDGE_AUDIENCES = ["all"] + USER_ROLES

# 六大知识模块（与需求表对齐）
KNOWLEDGE_MODULES = [
    "心理学与情绪管理",
    "主播成长体系",
    "团队与管理",
    "识人识事与防骗",
    "个人成长与认知升级",
    "焦虑产物池",
]

# 等级经验曲线：达到该等级所需条目数
_LEVEL_THRESHOLDS = [0, 5, 15, 30, 60, 100, 160, 250, 400, 600, 1000]


def _conn() -> sqlite3.Connection:
    Path(settings.database_path).parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(settings.database_path)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def init_db() -> None:
    with _conn() as conn:
        conn.executescript(_SCHEMA)
        conn.executescript(_PERSONA_SCHEMA)
        for table, col, sql in _MIGRATIONS:
            cols = [r[1] for r in conn.execute(f"PRAGMA table_info({table})")]
            if col not in cols:
                conn.execute(sql)


# ==================== 用户与登录 ====================


def create_user(username: str, pass_hash: str, salt: str, role: str) -> dict | None:
    """注册新用户；用户名已存在返回 None。"""
    if role not in USER_ROLES:
        raise ValueError(f"未知身份: {role}")
    uid = uuid.uuid4().hex[:12]
    now = time.time()
    with _conn() as conn:
        cur = conn.execute(
            "INSERT OR IGNORE INTO users (id, username, pass_hash, salt, role, created_at, last_active) VALUES (?, ?, ?, ?, ?, ?, ?)",
            (uid, username, pass_hash, salt, role, now, now),
        )
        if cur.rowcount == 0:
            return None
    return {"id": uid, "username": username, "role": role, "role_label": ROLE_LABELS[role], "created_at": now}


def get_user_by_name(username: str) -> dict | None:
    """按用户名查用户（含密码哈希，仅供登录校验内部使用）。"""
    with _conn() as conn:
        row = conn.execute("SELECT * FROM users WHERE username = ?", (username,)).fetchone()
    return dict(row) if row else None


def get_user(uid: str) -> dict | None:
    with _conn() as conn:
        row = conn.execute(
            "SELECT id, username, role, created_at, last_active FROM users WHERE id = ?", (uid,)
        ).fetchone()
    if not row:
        return None
    d = dict(row)
    d["role_label"] = ROLE_LABELS.get(d["role"], d["role"])
    return d


def create_token(uid: str) -> str:
    token = uuid.uuid4().hex + uuid.uuid4().hex[:16]
    with _conn() as conn:
        conn.execute(
            "INSERT INTO tokens (token, user_id, created_at) VALUES (?, ?, ?)",
            (token, uid, time.time()),
        )
    return token


def user_by_token(token: str) -> dict | None:
    """token → 用户；顺带刷新活跃时间。无效 token 返回 None。"""
    with _conn() as conn:
        row = conn.execute("SELECT user_id FROM tokens WHERE token = ?", (token,)).fetchone()
        if not row:
            return None
        conn.execute("UPDATE users SET last_active = ? WHERE id = ?", (time.time(), row["user_id"]))
    return get_user(row["user_id"])


def delete_token(token: str) -> None:
    with _conn() as conn:
        conn.execute("DELETE FROM tokens WHERE token = ?", (token,))


def list_users() -> list[dict]:
    """全部用户（操作端管理台用），附会话数统计。"""
    with _conn() as conn:
        rows = conn.execute(
            """SELECT u.id, u.username, u.role, u.created_at, u.last_active,
                      (SELECT COUNT(*) FROM sessions s WHERE s.user_id = u.id) AS session_count
               FROM users u ORDER BY u.created_at DESC"""
        ).fetchall()
    out = []
    for r in rows:
        d = dict(r)
        d["role_label"] = ROLE_LABELS.get(d["role"], d["role"])
        out.append(d)
    return out


def create_session(title: str = "新对话", user_id: str | None = None, role: str | None = None) -> dict:
    sid = uuid.uuid4().hex[:12]
    now = time.time()
    with _conn() as conn:
        conn.execute(
            "INSERT INTO sessions (id, title, created_at, updated_at, user_id, role) VALUES (?, ?, ?, ?, ?, ?)",
            (sid, title, now, now, user_id, role),
        )
    return {"id": sid, "title": title, "created_at": now}


def get_session(session_id: str) -> dict | None:
    """会话元信息（含归属用户与身份，WS 聊天据此隔离数据与知识范围）。"""
    with _conn() as conn:
        row = conn.execute(
            "SELECT id, title, user_id, role, created_at, updated_at FROM sessions WHERE id = ?",
            (session_id,),
        ).fetchone()
    return dict(row) if row else None


def list_sessions(user_id: str | None = None) -> list[dict]:
    """会话列表：给了 user_id 只看该用户的（数据隔离），不给则全量（操作端）。"""
    sql = "SELECT id, title, user_id, role, created_at, updated_at FROM sessions"
    params: list = []
    if user_id:
        sql += " WHERE user_id = ?"
        params.append(user_id)
    sql += " ORDER BY updated_at DESC"
    with _conn() as conn:
        rows = conn.execute(sql, params).fetchall()
    return [dict(r) for r in rows]


def get_messages(session_id: str, limit: int = 200) -> list[dict]:
    with _conn() as conn:
        rows = conn.execute(
            "SELECT role, content, created_at FROM messages WHERE session_id = ? ORDER BY id DESC LIMIT ?",
            (session_id, limit),
        ).fetchall()
    return [dict(r) for r in reversed(rows)]


def add_message(session_id: str, role: str, content: str) -> None:
    now = time.time()
    with _conn() as conn:
        conn.execute(
            "INSERT INTO messages (session_id, role, content, created_at) VALUES (?, ?, ?, ?)",
            (session_id, role, content, now),
        )
        # 用首条用户消息自动生成会话标题
        conn.execute(
            """UPDATE sessions SET updated_at = ?,
               title = CASE WHEN title = '新对话' AND ? = 'user'
                            THEN substr(?, 1, 20) ELSE title END
               WHERE id = ?""",
            (now, role, content, session_id),
        )


def delete_session(session_id: str) -> None:
    with _conn() as conn:
        conn.execute("DELETE FROM sessions WHERE id = ?", (session_id,))


def message_count(session_id: str) -> int:
    with _conn() as conn:
        return conn.execute(
            "SELECT COUNT(*) c FROM messages WHERE session_id = ?", (session_id,)
        ).fetchone()["c"]


# ==================== 主动陪伴（D3）====================


def last_activity() -> float:
    """全站最后活跃时间（所有会话 updated_at 的最大值），无会话返回 0。"""
    with _conn() as conn:
        row = conn.execute("SELECT MAX(updated_at) m FROM sessions").fetchone()
    return row["m"] or 0.0


def count_messages_since(ts: float) -> int:
    """指定时间戳之后的消息总数（用于久坐/长聊检测）。"""
    with _conn() as conn:
        return conn.execute(
            "SELECT COUNT(*) c FROM messages WHERE created_at >= ?", (ts,)
        ).fetchone()["c"]


# ==================== 三层记忆（D2-1）====================


def get_summary(session_id: str) -> dict | None:
    """会话摘要（含生成时的消息数），无则 None。"""
    with _conn() as conn:
        row = conn.execute(
            "SELECT session_id, summary, msg_count, updated_at FROM session_summaries WHERE session_id = ?",
            (session_id,),
        ).fetchone()
    return dict(row) if row else None


def upsert_summary(session_id: str, summary: str, msg_count: int) -> None:
    now = time.time()
    with _conn() as conn:
        conn.execute(
            """INSERT INTO session_summaries (session_id, summary, msg_count, updated_at)
               VALUES (?, ?, ?, ?)
               ON CONFLICT(session_id) DO UPDATE SET summary = ?, msg_count = ?, updated_at = ?""",
            (session_id, summary, msg_count, now, summary, msg_count, now),
        )


def list_summaries() -> list[dict]:
    """全部摘要（关联会话标题，供记忆页展示）。"""
    with _conn() as conn:
        rows = conn.execute(
            """SELECT s.session_id, s.summary, s.msg_count, s.updated_at, sess.title
               FROM session_summaries s JOIN sessions sess ON sess.id = s.session_id
               ORDER BY s.updated_at DESC"""
        ).fetchall()
    return [dict(r) for r in rows]


def add_memory(fact: str, source: str, user_id: str | None = None) -> dict | None:
    """新增事实记忆；已存在（UNIQUE 去重）则返回 None。"""
    fact = fact.strip()
    if not fact:
        return None
    mid = uuid.uuid4().hex[:12]
    now = time.time()
    with _conn() as conn:
        cur = conn.execute(
            "INSERT OR IGNORE INTO memories (id, fact, source, user_id, created_at) VALUES (?, ?, ?, ?, ?)",
            (mid, fact, source, user_id, now),
        )
        if cur.rowcount == 0:
            return None
    return {"id": mid, "fact": fact, "source": source, "user_id": user_id, "created_at": now}


def list_memories(user_id: str | None = None) -> list[dict]:
    """记忆列表：给了 user_id 只看该用户的（数据隔离），不给则全量（操作端记忆页）。"""
    sql = "SELECT id, fact, source, user_id, created_at FROM memories"
    params: list = []
    if user_id:
        sql += " WHERE user_id = ?"
        params.append(user_id)
    sql += " ORDER BY created_at DESC"
    with _conn() as conn:
        rows = conn.execute(sql, params).fetchall()
    return [dict(r) for r in rows]


def delete_memory(mid: str) -> None:
    with _conn() as conn:
        conn.execute("DELETE FROM memories WHERE id = ?", (mid,))


# ==================== 情感状态机（D2-2）====================


def get_companion_state() -> dict:
    """单行状态（mood/affinity），不存在则按默认值创建。"""
    with _conn() as conn:
        row = conn.execute("SELECT mood, affinity, updated_at FROM companion_state WHERE id = 1").fetchone()
        if row is None:
            now = time.time()
            conn.execute(
                "INSERT INTO companion_state (id, mood, affinity, updated_at) VALUES (1, 0, 0, ?)",
                (now,),
            )
            return {"mood": 0.0, "affinity": 0.0, "updated_at": now}
    return dict(row)


def save_companion_state(mood: float, affinity: float) -> dict:
    now = time.time()
    with _conn() as conn:
        conn.execute(
            "UPDATE companion_state SET mood = ?, affinity = ?, updated_at = ? WHERE id = 1",
            (mood, affinity, now),
        )
    return {"mood": mood, "affinity": affinity, "updated_at": now}


# ==================== 知识库 ====================


def _row_to_entry(r: sqlite3.Row) -> dict:
    d = dict(r)
    d["tags"] = [t for t in d["tags"].split(",") if t]
    return d


def add_knowledge(
    module: str,
    content: str,
    title: str = "",
    tags: list[str] | None = None,
    audience: str = "all",
) -> dict:
    """新增知识条目。title 为空时取内容前 20 字（焦虑产物池快速录入场景）。
    audience: all=全身份可见，player/streamer/manager=仅对应身份可见。"""
    if module not in KNOWLEDGE_MODULES:
        raise ValueError(f"未知模块: {module}")
    if audience not in KNOWLEDGE_AUDIENCES:
        raise ValueError(f"未知面向人群: {audience}")
    kid = uuid.uuid4().hex[:12]
    now = time.time()
    title = title.strip() or content.strip()[:20]
    tag_str = ",".join(t.strip() for t in (tags or []) if t.strip())
    with _conn() as conn:
        conn.execute(
            "INSERT INTO knowledge (id, module, title, content, tags, audience, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
            (kid, module, title, content.strip(), tag_str, audience, now, now),
        )
    return {"id": kid, "module": module, "title": title, "content": content.strip(),
            "tags": tags or [], "audience": audience, "created_at": now}


def list_knowledge(
    module: str | None = None,
    tag: str | None = None,
    q: str | None = None,
    limit: int = 100,
    audience: str | None = None,
) -> list[dict]:
    """条目列表：模块/标签筛选 + 标题与内容的子串全文检索（中文友好）。
    audience 给定时只返回「所有人 + 该身份」可见的条目（用户端按身份过滤）。"""
    sql = "SELECT * FROM knowledge WHERE 1=1"
    params: list = []
    if audience:
        sql += " AND audience IN ('all', ?)"
        params.append(audience)
    if module:
        sql += " AND module = ?"
        params.append(module)
    if tag:
        sql += " AND (',' || tags || ',') LIKE ?"
        params.append(f"%,{tag},%")
    if q:
        sql += " AND (title LIKE ? OR content LIKE ? OR tags LIKE ?)"
        like = f"%{q}%"
        params += [like, like, like]
    sql += " ORDER BY created_at DESC LIMIT ?"
    params.append(limit)
    with _conn() as conn:
        rows = conn.execute(sql, params).fetchall()
    return [_row_to_entry(r) for r in rows]


def delete_knowledge(kid: str) -> None:
    with _conn() as conn:
        conn.execute("DELETE FROM knowledge WHERE id = ?", (kid,))


def list_tags() -> list[str]:
    """全部标签（去重，按使用频率降序）。"""
    with _conn() as conn:
        rows = conn.execute("SELECT tags FROM knowledge WHERE tags != ''").fetchall()
    count: dict[str, int] = {}
    for r in rows:
        for t in r["tags"].split(","):
            if t:
                count[t] = count.get(t, 0) + 1
    return sorted(count, key=lambda t: -count[t])


def knowledge_stats() -> dict:
    """游戏化成长数据：总条目、各模块计数、连续记录天数、等级进度。"""
    with _conn() as conn:
        total = conn.execute("SELECT COUNT(*) c FROM knowledge").fetchone()["c"]
        per_module = {
            r["module"]: r["c"]
            for r in conn.execute("SELECT module, COUNT(*) c FROM knowledge GROUP BY module").fetchall()
        }
        days = [
            r["d"]
            for r in conn.execute(
                "SELECT DISTINCT date(created_at, 'unixepoch', 'localtime') d FROM knowledge ORDER BY d DESC"
            ).fetchall()
        ]

    # 连续记录天数：从今天（或最近有记录的一天）往前数连续天数
    import datetime

    streak = 0
    if days:
        today = datetime.date.today()
        first = datetime.date.fromisoformat(days[0])
        if (today - first).days <= 1:  # 今天或昨天有记录才算 streak 存续
            streak = 1
            for i in range(1, len(days)):
                prev = datetime.date.fromisoformat(days[i - 1])
                cur = datetime.date.fromisoformat(days[i])
                if (prev - cur).days == 1:
                    streak += 1
                else:
                    break

    # 等级计算
    level = 1
    for i, threshold in enumerate(_LEVEL_THRESHOLDS):
        if total >= threshold:
            level = i + 1
    idx = min(level, len(_LEVEL_THRESHOLDS) - 1)
    next_target = _LEVEL_THRESHOLDS[idx] if idx < len(_LEVEL_THRESHOLDS) else _LEVEL_THRESHOLDS[-1]
    current_base = _LEVEL_THRESHOLDS[idx - 1] if idx > 0 else 0

    return {
        "total": total,
        "per_module": {m: per_module.get(m, 0) for m in KNOWLEDGE_MODULES},
        "streak_days": streak,
        "level": level,
        "level_progress": total - current_base,
        "level_target": next_target - current_base,
        "next_level_total": next_target,
    }


# ==================== 用户成长系统（XP 与等级） ====================

# 经验值规则：聊天每条 +2，回应台每次 +5，蒸馏器每次 +8，结成关系双方各 +10
XP_CHAT = 2
XP_RESPOND = 5
XP_DISTILL = 8
XP_BOND = 10


def _xp_need(level: int) -> int:
    """升到 level 级所需的累计 XP（level 从 1 开始）。曲线：10*(L-1)*L。"""
    return 10 * (level - 1) * level


def _level_of(xp: int) -> int:
    level = 1
    while xp >= _xp_need(level + 1):
        level += 1
    return level


def add_xp(uid: str, amount: int) -> dict | None:
    """给用户加经验，返回成长快照（含是否升级）。用户不存在返回 None。"""
    with _conn() as conn:
        row = conn.execute("SELECT xp FROM users WHERE id = ?", (uid,)).fetchone()
        if not row:
            return None
        old_xp = row["xp"]
        new_xp = old_xp + amount
        conn.execute("UPDATE users SET xp = ? WHERE id = ?", (new_xp, uid))
    snap = growth_snapshot(uid)
    if snap is not None:
        snap["leveled_up"] = _level_of(new_xp) > _level_of(old_xp)
    return snap


def growth_snapshot(uid: str) -> dict | None:
    """成长快照：等级、经验条进度、身份。形如「玩家 Lv.8」。"""
    user = get_user(uid)
    if not user:
        return None
    with _conn() as conn:
        row = conn.execute("SELECT xp FROM users WHERE id = ?", (uid,)).fetchone()
    xp = row["xp"] if row else 0
    level = _level_of(xp)
    cur_base = _xp_need(level)
    next_need = _xp_need(level + 1)
    return {
        "xp": xp,
        "level": level,
        "role": user["role"],
        "role_label": user["role_label"],
        "title": f"{user['role_label']} Lv.{level}",
        "xp_into_level": xp - cur_base,
        "xp_for_next": next_need - cur_base,
        "progress": round((xp - cur_base) / (next_need - cur_base) * 100),
    }


# ==================== 社交系统（拜师 + 绑关系） ====================

# 关系类型：mentor=拜师（师徒），lover=恋人，bestie=闺蜜，friend=好友
RELATION_TYPES = {"mentor": "拜师", "lover": "恋人", "bestie": "闺蜜", "friend": "好友"}


def search_users(query: str, exclude_id: str) -> list[dict]:
    """按用户名模糊搜索（排除自己），供社交页找人用。"""
    with _conn() as conn:
        rows = conn.execute(
            "SELECT id, username, role FROM users WHERE username LIKE ? AND id != ? ORDER BY created_at DESC LIMIT 20",
            (f"%{query.strip()}%", exclude_id),
        ).fetchall()
    out = []
    for r in rows:
        d = dict(r)
        d["role_label"] = ROLE_LABELS.get(d["role"], d["role"])
        out.append(d)
    return out


def _relation_row(r: sqlite3.Row, viewer_id: str) -> dict:
    d = dict(r)
    d["type_label"] = RELATION_TYPES.get(d["type"], d["type"])
    other_id = d["to_id"] if d["from_id"] == viewer_id else d["from_id"]
    other = get_user(other_id)
    d["other"] = (
        {"id": other["id"], "username": other["username"], "role": other["role"], "role_label": other["role_label"]}
        if other
        else None
    )
    d["direction"] = "out" if d["from_id"] == viewer_id else "in"
    return d


def create_relation(from_id: str, to_username: str, rtype: str) -> dict:
    """发起拜师/绑关系申请。返回 {"relation": ...} 或 {"error": ...}。"""
    if rtype not in RELATION_TYPES:
        return {"error": "未知关系类型"}
    target = get_user_by_name(to_username.strip())
    if not target:
        return {"error": "没找到这个用户，检查下名字"}
    to_id = target["id"]
    if to_id == from_id:
        return {"error": "不能和自己绑关系哦"}
    with _conn() as conn:
        dup = conn.execute(
            """SELECT id, status FROM relations
               WHERE type = ? AND status IN ('pending', 'active')
               AND ((from_id = ? AND to_id = ?) OR (from_id = ? AND to_id = ?))""",
            (rtype, from_id, to_id, to_id, from_id),
        ).fetchone()
        if dup:
            return {"error": "你们之间已有这段关系（或申请待处理）"}
        rid = uuid.uuid4().hex[:12]
        conn.execute(
            "INSERT INTO relations (id, from_id, to_id, type, status, created_at) VALUES (?, ?, ?, ?, 'pending', ?)",
            (rid, from_id, to_id, rtype, time.time()),
        )
        row = conn.execute("SELECT * FROM relations WHERE id = ?", (rid,)).fetchone()
    return {"relation": _relation_row(row, from_id)}


def relations_for(uid: str) -> dict:
    """我的关系全貌：待我处理的申请 / 我发出的申请 / 已结成的关系。"""
    with _conn() as conn:
        rows = conn.execute(
            "SELECT * FROM relations WHERE from_id = ? OR to_id = ? ORDER BY created_at DESC",
            (uid, uid),
        ).fetchall()
    incoming, outgoing, bonds = [], [], []
    for r in rows:
        d = _relation_row(r, uid)
        if d["status"] == "active":
            bonds.append(d)
        elif d["status"] == "pending":
            (outgoing if d["from_id"] == uid else incoming).append(d)
    return {"incoming": incoming, "outgoing": outgoing, "bonds": bonds}


def respond_relation(rid: str, uid: str, accept: bool) -> dict:
    """处理发给我的申请：接受则结成关系（双方各 +10 XP），拒绝则标记 rejected。"""
    with _conn() as conn:
        row = conn.execute("SELECT * FROM relations WHERE id = ?", (rid,)).fetchone()
        if not row or row["to_id"] != uid or row["status"] != "pending":
            return {"error": "申请不存在或已处理"}
        conn.execute(
            "UPDATE relations SET status = ?, responded_at = ? WHERE id = ?",
            ("active" if accept else "rejected", time.time(), rid),
        )
    if accept:
        add_xp(row["from_id"], XP_BOND)
        add_xp(row["to_id"], XP_BOND)
    return {"ok": True, "accepted": accept}


def delete_relation(rid: str, uid: str) -> dict:
    """解除关系/撤回申请：双方当事人都可以删。"""
    with _conn() as conn:
        row = conn.execute("SELECT from_id, to_id FROM relations WHERE id = ?", (rid,)).fetchone()
        if not row or uid not in (row["from_id"], row["to_id"]):
            return {"error": "关系不存在"}
        conn.execute("DELETE FROM relations WHERE id = ?", (rid,))
    return {"ok": True}


# ==================== 人物档案（蒸馏结果的持久化） ====================

_PERSONA_SCHEMA = """
CREATE TABLE IF NOT EXISTS personas (
    id            TEXT PRIMARY KEY,
    user_id       TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name          TEXT NOT NULL,
    profile       TEXT NOT NULL,
    trust_score   INTEGER NOT NULL DEFAULT 50,
    intimacy_score INTEGER NOT NULL DEFAULT 50,
    distill_count INTEGER NOT NULL DEFAULT 1,
    created_at    REAL NOT NULL,
    updated_at    REAL NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_personas_user_name ON personas(user_id, name);
"""


def init_personas() -> None:
    with _conn() as conn:
        conn.executescript(_PERSONA_SCHEMA)


def save_persona(uid: str, name: str, profile: dict) -> dict:
    """存档：同名则覆盖更新（合并由上层做完再调这里），蒸馏次数 +1。"""
    import json as _json

    name = name.strip()[:30]
    trust = int(profile.get("trust_score", 50))
    intimacy = int(profile.get("intimacy_score", 50))
    now = time.time()
    with _conn() as conn:
        row = conn.execute(
            "SELECT id, distill_count FROM personas WHERE user_id = ? AND name = ?",
            (uid, name),
        ).fetchone()
        if row:
            conn.execute(
                "UPDATE personas SET profile = ?, trust_score = ?, intimacy_score = ?, distill_count = ?, updated_at = ? WHERE id = ?",
                (_json.dumps(profile, ensure_ascii=False), trust, intimacy, row["distill_count"] + 1, now, row["id"]),
            )
            pid, count = row["id"], row["distill_count"] + 1
            merged = True
        else:
            pid = uuid.uuid4().hex[:12]
            conn.execute(
                "INSERT INTO personas (id, user_id, name, profile, trust_score, intimacy_score, distill_count, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)",
                (pid, uid, name, _json.dumps(profile, ensure_ascii=False), trust, intimacy, now, now),
            )
            count, merged = 1, False
    return {"id": pid, "name": name, "distill_count": count, "merged": merged, "trust_score": trust, "intimacy_score": intimacy}


def get_persona_profile(uid: str, name: str) -> dict | None:
    """取某人的完整画像 JSON（合并时要用）。"""
    import json as _json

    with _conn() as conn:
        row = conn.execute(
            "SELECT profile FROM personas WHERE user_id = ? AND name = ?",
            (uid, name.strip()[:30]),
        ).fetchone()
    return _json.loads(row["profile"]) if row else None


def list_personas(uid: str) -> list[dict]:
    """我身边的人：按更新时间倒序，附带画像里的标签供卡片展示。"""
    import json as _json

    with _conn() as conn:
        rows = conn.execute(
            "SELECT id, name, profile, trust_score, intimacy_score, distill_count, updated_at FROM personas WHERE user_id = ? ORDER BY updated_at DESC",
            (uid,),
        ).fetchall()
    out = []
    for r in rows:
        d = dict(r)
        try:
            p = _json.loads(d.pop("profile"))
            d["label"] = (p.get("profile") or {}).get("label", "")
            d["summary"] = (p.get("profile") or {}).get("summary", "")
            dark = p.get("dark_side") or []
            d["top_danger"] = max((x.get("danger", "低") for x in dark), key=lambda x: "低中高".find(x), default=None)
        except Exception:
            d["label"] = d["summary"] = ""
            d["top_danger"] = None
        out.append(d)
    return out


def get_persona(pid: str, uid: str) -> dict | None:
    import json as _json

    with _conn() as conn:
        row = conn.execute(
            "SELECT * FROM personas WHERE id = ? AND user_id = ?", (pid, uid)
        ).fetchone()
    if not row:
        return None
    d = dict(row)
    d["profile"] = _json.loads(d["profile"])
    return d


def delete_persona(pid: str, uid: str) -> dict:
    with _conn() as conn:
        cur = conn.execute("DELETE FROM personas WHERE id = ? AND user_id = ?", (pid, uid))
    return {"ok": cur.rowcount > 0}
