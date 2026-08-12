"""LLM 提供商抽象层：所有提供商实现统一接口，配置切换实现。"""
from .base import LLMProvider, Message
from .mock import MockProvider
from .openai_compat import OpenAICompatProvider

_PROVIDERS: dict[str, type[LLMProvider]] = {
    "mock": MockProvider,
    "openai": OpenAICompatProvider,
}


def create_provider(name: str) -> LLMProvider:
    if name not in _PROVIDERS:
        raise ValueError(f"未知 LLM 提供商: {name}，可选: {list(_PROVIDERS)}")
    return _PROVIDERS[name]()


__all__ = ["LLMProvider", "Message", "create_provider"]
