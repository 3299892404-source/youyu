"""Mock 提供商：无需 API key，用于本地开发和链路验证。"""
import asyncio
from typing import Any, AsyncIterator

from .base import LLMProvider, Message

_REPLIES = [
    "我在呢。慢慢说，我在听。",
    "嗯，这件事让你不舒服了对吗？愿意多讲一点吗？",
    "听起来你脑子里又停不下来了。要不，我们先把现在最绕的那件事写下来？",
    "你不用急着变好，先把自己照顾好，剩下的我们一点一点来。",
    "这个想法挺有意思的，把它记进知识库吧，别让它白白溜走。",
]


class MockProvider(LLMProvider):
    name = "mock"

    def __init__(self) -> None:
        self._turn = 0

    async def chat_stream(
        self,
        messages: list[Message],
        context: list[dict[str, Any]] | None = None,
    ) -> AsyncIterator[str]:
        # RAG 演示：召回相关知识时，回复中引用它
        if context:
            first = context[0]
            reply = (
                f"你说的这个，让我想起你在知识库里写过「{first['title']}」——"
                f"{first['content'][:40]}……你看，答案其实一直在你自己这里。"
            )
        else:
            reply = _REPLIES[self._turn % len(_REPLIES)]
            self._turn += 1
        for ch in reply:
            await asyncio.sleep(0.03)  # 模拟流式输出
            yield ch
