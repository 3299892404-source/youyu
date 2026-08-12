"""知识库检索：按相似度召回相关条目（全量打分，条目量级 <1k 时性能足够）。"""
from ..storage import db
from .embedder import create_embedder

_embedder = create_embedder()

# 低于该相似度视为不相关（bigram 向量经验阈值）
_SCORE_THRESHOLD = 0.08


async def retrieve(query: str, top_k: int = 3, role: str | None = None) -> list[dict]:
    """返回与 query 最相关的知识条目（带 score），按相似度降序。
    role 给定时只检索「所有人 + 该身份」可见的条目（玩家/主播/管理各看各的）。"""
    entries = db.list_knowledge(limit=1000, audience=role)
    if not entries or not query.strip():
        return []

    qv = await _embedder.embed(query)
    scored = []
    for e in entries:
        ev = await _embedder.embed(f"{e['title']} {e['content']} {' '.join(e['tags'])}")
        score = _embedder.cosine(qv, ev)
        if score >= _SCORE_THRESHOLD:
            scored.append({**e, "score": round(score, 4)})
    scored.sort(key=lambda x: -x["score"])
    return scored[:top_k]


async def related(kid: str, top_k: int = 3) -> list[dict]:
    """与指定条目最相似的其他条目（关联推荐）。"""
    entries = db.list_knowledge(limit=1000)
    target = next((e for e in entries if e["id"] == kid), None)
    if not target:
        return []
    tv = await _embedder.embed(f"{target['title']} {target['content']} {' '.join(target['tags'])}")
    scored = []
    for e in entries:
        if e["id"] == kid:
            continue
        ev = await _embedder.embed(f"{e['title']} {e['content']} {' '.join(e['tags'])}")
        score = _embedder.cosine(tv, ev)
        if score >= _SCORE_THRESHOLD:
            scored.append({**e, "score": round(score, 4)})
    scored.sort(key=lambda x: -x["score"])
    return scored[:top_k]
