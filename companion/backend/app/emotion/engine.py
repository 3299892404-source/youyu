"""情感状态机引擎：状态读取（含时间衰减）、对话增量、语气提示生成。"""
import time

from ..storage import db
from . import rules


def _apply_decay(state: dict) -> dict:
    """心情随时间向 0 自然回落（正减负增），最多累计 72 小时。"""
    now = time.time()
    hours = min((now - state["updated_at"]) / 3600, rules.MOOD_DECAY_CAP_HOURS)
    if hours < 0.01:
        return state
    decay = hours * rules.MOOD_DECAY_PER_HOUR
    mood = state["mood"]
    # 向 0 回落，过 0 停 0
    mood = max(0.0, mood - decay) if mood > 0 else min(0.0, mood + decay)
    return db.save_companion_state(rules.clamp_mood(mood), state["affinity"])


def get_state() -> dict:
    """当前状态（含衰减结算），附带展示用标签。"""
    state = _apply_decay(db.get_companion_state())
    return {
        "mood": round(state["mood"], 1),
        "affinity": round(state["affinity"], 1),
        "mood_label": rules.mood_label(state["mood"]),
        "mood_emoji": rules.mood_emoji(state["mood"]),
    }


def on_chat_turn() -> dict:
    """一次有效对话后：心情 +、好感度 +，返回最新状态。"""
    state = _apply_decay(db.get_companion_state())
    new = db.save_companion_state(
        rules.clamp_mood(state["mood"] + rules.DELTA_CHAT_MOOD),
        rules.clamp_affinity(state["affinity"] + rules.DELTA_CHAT_AFFINITY),
    )
    return {
        "mood": round(new["mood"], 1),
        "affinity": round(new["affinity"], 1),
        "mood_label": rules.mood_label(new["mood"]),
        "mood_emoji": rules.mood_emoji(new["mood"]),
    }


def tone_prompt(state: dict) -> str:
    """根据心情/好感度生成注入 system 的语气提示。"""
    mood, affinity = state["mood"], state["affinity"]
    if mood < rules.MOOD_LOW:
        tone = "你今天心情有些低落，说话更安静、更轻，回复短一些。"
    elif mood > rules.MOOD_HIGH:
        tone = "你今天心情很好，语气轻快活泼，可以多用一些感叹和表情词。"
    else:
        tone = "你今天心情平静，语气温和从容。"
    if affinity >= 60:
        rel = "你和用户已经很熟悉了，可以像老朋友一样自然地称呼和关心 ta。"
    elif affinity >= 20:
        rel = "你和用户渐渐熟悉了，语气可以更亲近一些。"
    else:
        rel = "你和用户刚刚认识，保持温暖但不过分热切。"
    return f"【你的状态】{tone}{rel}"
