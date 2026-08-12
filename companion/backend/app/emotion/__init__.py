"""情感状态机（D2-2）：心情/好感度的数值规则与状态流转。

所有可调数值集中在 rules.py，方便后续调手感。
"""
from .engine import get_state, on_chat_turn, tone_prompt

__all__ = ["get_state", "on_chat_turn", "tone_prompt"]
