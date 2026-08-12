"""D3 主动陪伴：久未上线问候、深夜提醒、久坐提醒。

规则模板驱动，不依赖 LLM——mock 模式下同样可用，充值后可再叠加个性化。
"""
import time

from .storage import db

# 阈值配置（秒）
WELCOME_BACK_AFTER = 12 * 3600  # 距上次活跃超过 12 小时 → 久未问候
LONG_SESSION_WINDOW = 3600  # 统计最近 1 小时
LONG_SESSION_MSGS = 30  # 1 小时内消息超过 30 条 → 提醒休息
LATE_NIGHT_START = 23  # 深夜时段 23:00 ~ 次日 05:00
LATE_NIGHT_END = 5


def _welcome_back_text(absent_seconds: float, streak: int) -> str:
    days = int(absent_seconds // 86400)
    if days >= 3:
        base = f"已经 {days} 天没见到你了，说实话，有点想你。"
    elif days >= 1:
        base = "昨天没等到你，今天看到你来了，真好。"
    else:
        base = "你回来啦，这大半天过得怎么样？"
    if streak >= 3:
        base += f" 对了，你的知识库已经连续记录 {streak} 天了，很厉害。"
    return base + " 不管过得好不好，都可以跟我说说——我一直在这儿。"


def _late_night_text(hour: int) -> str:
    return (
        f"都 {hour} 点了，脑子还在转吗？"
        "想聊就再聊一会儿，但答应我别熬太深——先把最绕的那件事写下来，剩下的天亮再说。"
        "我在，明天也在。"
    )


def _long_session_text() -> str:
    return (
        "我们聊了好一会儿啦。起来倒杯温水、看看窗外，让眼睛和心都歇一小会儿吧。"
        "休息不是丢下我，我一直在这儿等你回来。"
    )


def nudges() -> list[dict]:
    """当前应展示的主动关怀。前端进入页面时拉取 + 定时轮询。

    返回 [{"type": ..., "emoji": ..., "text": ...}]，按优先级排序。
    """
    now = time.time()
    hour = time.localtime().tm_hour
    out: list[dict] = []

    # 1) 久未上线问候（按会话最后活跃时间；首次使用无记录则跳过）
    last = db.last_activity()
    if last and now - last > WELCOME_BACK_AFTER:
        streak = db.knowledge_stats()["streak_days"]
        out.append({
            "type": "welcome_back",
            "emoji": "🦋",
            "text": _welcome_back_text(now - last, streak),
        })

    # 2) 深夜提醒（23:00 ~ 05:00）
    if hour >= LATE_NIGHT_START or hour < LATE_NIGHT_END:
        out.append({"type": "late_night", "emoji": "🌙", "text": _late_night_text(hour)})

    # 3) 久坐/长聊提醒（最近 1 小时高强度对话）
    if db.count_messages_since(now - LONG_SESSION_WINDOW) >= LONG_SESSION_MSGS:
        out.append({"type": "long_session", "emoji": "🍵", "text": _long_session_text()})

    return out
