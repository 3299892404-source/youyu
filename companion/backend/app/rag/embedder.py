"""向量化器：统一接口，两种实现可插拔。

- BigramEmbedder：纯 Python 字符二元组哈希向量，零依赖、离线可用，中文短文本效果好
- OpenAIEmbedder：任何 OpenAI 兼容的 /embeddings 端点（配 EMBED_API_KEY 后启用）
"""
import hashlib
import math
import re
from abc import ABC, abstractmethod

import httpx

from ..config import settings

_DIM = 512  # bigram 哈希向量维度


def _tokenize(text: str) -> list[str]:
    """字符二元组 + 单字（兜底），中英文混排均可用。"""
    text = re.sub(r"\s+", "", text.lower())
    if not text:
        return []
    if len(text) == 1:
        return [text]
    return [text[i : i + 2] for i in range(len(text) - 1)]


class Embedder(ABC):
    name = "base"

    @abstractmethod
    async def embed(self, text: str) -> dict[int, float]:
        """返回稀疏向量 {维度: 值}（已 L2 归一化）。"""
        ...

    @staticmethod
    def cosine(a: dict[int, float], b: dict[int, float]) -> float:
        """稀疏余弦相似度（向量已归一化时即点积）。"""
        if len(a) > len(b):
            a, b = b, a
        return sum(v * b.get(k, 0.0) for k, v in a.items())


class BigramEmbedder(Embedder):
    name = "bigram"

    async def embed(self, text: str) -> dict[int, float]:
        vec: dict[int, float] = {}
        for tok in _tokenize(text):
            h = int(hashlib.md5(tok.encode()).hexdigest(), 16) % _DIM
            vec[h] = vec.get(h, 0.0) + 1.0
        norm = math.sqrt(sum(v * v for v in vec.values())) or 1.0
        return {k: v / norm for k, v in vec.items()}


class OpenAIEmbedder(Embedder):
    name = "openai"

    async def embed(self, text: str) -> dict[int, float]:
        if not settings.embed_api_key:
            raise RuntimeError("未配置 EMBED_API_KEY")
        async with httpx.AsyncClient(timeout=30) as client:
            resp = await client.post(
                f"{settings.embed_base_url}/embeddings",
                json={"model": settings.embed_model, "input": text},
                headers={"Authorization": f"Bearer {settings.embed_api_key}"},
            )
            resp.raise_for_status()
            dense: list[float] = resp.json()["data"][0]["embedding"]
        norm = math.sqrt(sum(v * v for v in dense)) or 1.0
        return {i: v / norm for i, v in enumerate(dense)}


def create_embedder() -> Embedder:
    """配了 embedding key 用真实 embedding，否则回退到本地 bigram。"""
    if settings.embed_api_key:
        return OpenAIEmbedder()
    return BigramEmbedder()
