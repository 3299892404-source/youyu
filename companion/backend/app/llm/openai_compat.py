"""OpenAI 兼容 API 提供商：支持 DeepSeek / 智谱 / Kimi / OpenAI 等。"""
from typing import AsyncIterator

import httpx

from ..config import settings
from .base import LLMProvider, Message

SYSTEM_PROMPT = (
    "你是「暖屿」，一个温暖、真诚的情感陪伴伙伴。"
    "你善于倾听，不说教，不评判。回复简短自然，像朋友聊天一样，"
    "适当回应对方的情绪，偶尔引导对方把想法写下来。"
    "如果提供了「用户知识库相关内容」，优先结合这些内容回应——"
    "那是用户自己写下的经验和思考，引用时语气自然，不要生硬罗列。"
)


def _build_system(context: list[dict] | None) -> str:
    if not context:
        return SYSTEM_PROMPT
    lines = [SYSTEM_PROMPT, "", "用户知识库相关内容："]
    for i, c in enumerate(context, 1):
        lines.append(f"{i}. 【{c['module']}】{c['title']}：{c['content']}")
    return "\n".join(lines)


class OpenAICompatProvider(LLMProvider):
    name = "openai"

    async def chat_stream(
        self,
        messages: list[Message],
        context: list[dict] | None = None,
    ) -> AsyncIterator[str]:
        if not settings.llm_api_key:
            raise RuntimeError("未配置 LLM_API_KEY，请在 backend/.env 中填写")

        payload = {
            "model": settings.llm_model,
            "messages": [{"role": "system", "content": _build_system(context)}, *messages],
            "stream": True,
        }
        headers = {"Authorization": f"Bearer {settings.llm_api_key}"}

        async with httpx.AsyncClient(timeout=60) as client:
            async with client.stream(
                "POST", f"{settings.llm_base_url}/chat/completions",
                json=payload, headers=headers,
            ) as resp:
                resp.raise_for_status()
                async for line in resp.aiter_lines():
                    if not line.startswith("data:"):
                        continue
                    data = line[5:].strip()
                    if data == "[DONE]":
                        break
                    try:
                        import json
                        delta = json.loads(data)["choices"][0]["delta"]
                        if content := delta.get("content"):
                            yield content
                    except (ValueError, KeyError, IndexError):
                        continue
