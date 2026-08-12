"""LLM 提供商统一接口。"""
from abc import ABC, abstractmethod
from typing import Any, AsyncIterator, TypedDict


class Message(TypedDict):
    role: str  # system | user | assistant
    content: str


class LLMProvider(ABC):
    """所有 LLM 提供商实现此接口即可接入系统。"""

    name: str = "base"

    @abstractmethod
    async def chat_stream(
        self,
        messages: list[Message],
        context: list[dict[str, Any]] | None = None,
    ) -> AsyncIterator[str]:
        """流式生成回复，逐段 yield 文本增量。

        context: RAG 召回的相关知识库条目（含 title/content/module/score），
        由各提供商决定如何注入提示词。
        """
        ...
        yield ""  # pragma: no cover - 让子类成为异步生成器
