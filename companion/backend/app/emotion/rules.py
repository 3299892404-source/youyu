"""情感状态机数值规则——所有可调参数集中在这一处，改手感只动这里。"""

# 取值范围
MOOD_MIN, MOOD_MAX = -100.0, 100.0
AFFINITY_MIN, AFFINITY_MAX = 0.0, 100.0

# 每次有效对话（用户发消息且得到回复）
DELTA_CHAT_MOOD = 2.0       # 有人陪说话，心情小幅上扬
DELTA_CHAT_AFFINITY = 1.0   # 好感度只增难减

# 时间衰减：心情是自然流动的，不聊会慢慢回落到平静
MOOD_DECAY_PER_HOUR = 1.0   # 每小时向 0 回落 1 点（正减负增）
MOOD_DECAY_CAP_HOURS = 72.0 # 最多累计 72 小时的衰减，防止久未上线心情崩到底

# 心情分段（表情/语气联动的阈值）
MOOD_LOW = -30.0    # 低于此值：低落，安静
MOOD_HIGH = 30.0    # 高于此值：开心，活泼


def clamp_mood(v: float) -> float:
    return max(MOOD_MIN, min(MOOD_MAX, v))


def clamp_affinity(v: float) -> float:
    return max(AFFINITY_MIN, min(AFFINITY_MAX, v))


def mood_label(mood: float) -> str:
    if mood < MOOD_LOW:
        return "低落"
    if mood > MOOD_HIGH:
        return "开心"
    return "平静"


def mood_emoji(mood: float) -> str:
    if mood < MOOD_LOW:
        return "🌧️"
    if mood > MOOD_HIGH:
        return "🌤️"
    return "😌"
