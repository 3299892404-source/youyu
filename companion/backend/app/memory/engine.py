"""三层记忆引擎（D2-1）：事实抽取、会话摘要、记忆检索。

设计原则（与全项目一致）：无 API key 时用规则法全流程可跑；
配置了 OpenAI 兼容 key 后，摘要与事实抽取自动升级为 LLM 生成。
"""
import re
from typing import TYPE_CHECKING

from ..rag.embedder import create_embedder
from ..storage import db

if TYPE_CHECKING:
    from ..llm.base import LLMProvider, Message

_embedder = create_embedder()

# 低于该相似度视为不相关（与 rag/retriever 保持同一经验阈值）
_SCORE_THRESHOLD = 0.08


# ==================== 事实抽取 ====================

# Mock（规则）抽取：命中一个模式产出一条标准化事实陈述。
# 边界说明：句式不匹配就抽不到，这是规则法的固有取舍；配 key 后由 LLM 兜底。
_FACT_PATTERNS: list[tuple[re.Pattern[str], str]] = [
    (re.compile(r"我叫(?P<x>[\u4e00-\u9fffA-Za-z0-9_]{1,12})[，。,.!！]?"), "用户的名字是 {x}"),
    (re.compile(r"我的名字是(?P<x>[\u4e00-\u9fffA-Za-z0-9_]{1,12})[，。,.!！]?"), "用户的名字是 {x}"),
    (re.compile(r"我喜欢(?P<x>[^，。,.!！?？；;]{1,20})"), "用户喜欢 {x}"),
    (re.compile(r"我讨厌(?P<x>[^，。,.!！?？；;]{1,20})"), "用户讨厌 {x}"),
    (re.compile(r"我不喜欢(?P<x>[^，。,.!！?？；;]{1,20})"), "用户不喜欢 {x}"),
    (re.compile(r"我最近总是(?P<x>[^，。,.!！?？]{1,24})"), "用户最近总是 {x}"),
    (re.compile(r"我老是(?P<x>[^，。,.!！?？]{1,24})"), "用户最近总是 {x}"),
    (re.compile(r"(?:我又?)?睡不着|失眠"), "用户有失眠困扰"),
]


def extract_facts_rules(text: str) -> list[str]:
    """规则法事实抽取（Mock 模式兜底）。问句误命中会被过滤。"""
    facts: list[str] = []
    for pattern, template in _FACT_PATTERNS:
        m = pattern.search(text)
        if m:
            x = (m.groupdict().get("x") or "").strip()
            # 过滤疑问句误命中（如"你知道我叫什么名字吗"里的"什么名字吗"）
            if x and any(w in x for w in ("什么", "谁", "吗", "哪", "怎")):
                continue
            fact = template.format(x=x).rstrip(" ")
            if fact not in facts:
                facts.append(fact)
    return facts


async def _llm_complete(provider: "LLMProvider", prompt: str) -> str:
    """用已配置的 LLM 跑一段非流式补全（收集流式增量）。"""
    out = ""
    async for delta in provider.chat_stream([{"role": "user", "content": prompt}]):
        out += delta
    return out.strip()


async def extract_facts(text: str, provider: "LLMProvider | None" = None) -> list[str]:
    """抽取用户消息中关于用户的稳定事实。有 LLM 用 LLM，失败/无则规则法。"""
    if provider is not None and provider.name != "mock":
        try:
            raw = await _llm_complete(
                provider,
                "从下面这句话中抽取关于说话者的稳定事实（名字、喜好、习惯、持续的困扰）。"
                "每行一条，以「- 」开头，用第三人称（用户…）。没有事实就只输出「无」。\n\n" + text,
            )
            facts = [
                line.lstrip("- ").strip()
                for line in raw.splitlines()
                if line.strip().startswith("-") and "无" != line.strip().lstrip("- ").strip()
            ]
            if facts:
                return facts[:5]
        except Exception:
            pass  # LLM 失败回落规则法
    return extract_facts_rules(text)


# ==================== 会话摘要 ====================

_SUMMARY_PROMPT = (
    "把下面的对话压缩成一段 100 字以内的第三人称摘要，"
    "聚焦用户谈到的事情、情绪和结论，不要评价，不要建议：\n\n"
)


def _summarize_rules(messages: list[dict]) -> str:
    """规则法摘要：抽取用户消息首句 + 末条 assistant 回复首句，压缩拼接。"""
    user_firsts: list[str] = []
    for m in messages:
        if m["role"] != "user":
            continue
        first = re.split(r"[。!！?？\n]", m["content"].strip(), maxsplit=1)[0].strip()
        if first:
            user_firsts.append(first)
    parts: list[str] = []
    total = 0
    for s in user_firsts:
        if total + len(s) > 140:
            break
        parts.append(s)
        total += len(s)
    if not parts:
        return ""
    return "用户谈到了：" + "；".join(parts) + "。"


async def summarize(messages: list[dict], provider: "LLMProvider | None" = None) -> str:
    """生成会话摘要。有 LLM 用 LLM，失败/无则规则法。"""
    if not messages:
        return ""
    if provider is not None and provider.name != "mock":
        try:
            transcript = "\n".join(
                f"{'用户' if m['role'] == 'user' else '暖屿'}：{m['content']}" for m in messages[-40:]
            )
            out = await _llm_complete(provider, _SUMMARY_PROMPT + transcript)
            if out:
                return out[:300]
        except Exception:
            pass
    return _summarize_rules(messages)


# ==================== 记忆检索 ====================


async def retrieve_memories(query: str, top_k: int = 3, user_id: str | None = None) -> list[dict]:
    """按相似度召回与当前消息相关的事实记忆（复用 bigram 向量全量打分）。
    user_id 给定时只检索该用户的记忆（多用户数据隔离）。"""
    entries = db.list_memories(user_id=user_id)
    if not entries or not query.strip():
        return []
    qv = await _embedder.embed(query)
    scored = []
    for e in entries:
        ev = await _embedder.embed(e["fact"])
        score = _embedder.cosine(qv, ev)
        if score >= _SCORE_THRESHOLD:
            scored.append({**e, "score": round(score, 4)})
    scored.sort(key=lambda x: -x["score"])
    return scored[:top_k]
