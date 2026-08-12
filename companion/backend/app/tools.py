"""用户端 AI 工具：答疑回应台 + 人物蒸馏器。

两个工具共用一套模式：结构化 prompt → LLM 非流式补全 → 提取 JSON。
原则（与视频中的模型一致）：不哄骗、不脑补、不用套路制造焦虑；
先守住事实、边界和选择权，再决定是否推进。
"""
import json
import re
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from .llm.base import LLMProvider

_RESPOND_TMPL = """你是「答疑回应台」的分析引擎，帮人把"对方说的话"变成一句可以直接发送的回复。
核心原则：不哄骗、不脑补、不用套路制造焦虑；先守住事实、边界和选择权，再决定是否推进。

对方说的话：
{question}

关系与背景：{background}
我想达到的结果：{goal}
分析深度：{depth}（极速=只看表面直接给回复；标准=常规分析；深度=完整判断依据）
表达语气：{tone}

严格输出一个 JSON 对象（不要输出任何其他文字、不要用 markdown 代码块）：
{{
  "best": "最推荐的一句回复，可直接发送，80字以内，{tone}风格",
  "alts": [
    {{"label": "更轻一点", "text": "语气更轻的备选回复"}},
    {{"label": "更直接一点", "text": "更直接明快的备选回复"}}
  ],
  "known": ["从输入中能确认的事实，2-4条"],
  "unknown": ["无法从输入确认的未知信息，2-4条"],
  "hypotheses": [
    {{"prob": "约35-45%", "text": "对局面的一种竞争性假设", "note": "该假设的依据或边界"}}
  ],
  "position": {{
    "goal": "本轮目标：这一轮沟通要确认什么",
    "strategy": "投入策略：给多少、观察什么",
    "stop_line": "止损线：出现什么信号就停止推进"
  }},
  "decision_tree": [
    {{"if": "如果对方……", "then": "你可以……"}}
  ]
}}
hypotheses 给 2-3 条，decision_tree 给 3-4 条。所有内容用中文。"""

_DISTILL_TMPL = """你是「人物蒸馏器」，把一份聊天记录蒸馏成"这个人的可对话认知模型"，
帮助使用者以后能和他聊下去、聊得好、也保护好自己。
原则：只基于文本证据，推测要标注；不美化、不粉饰、不回避人性的阴暗面；但也不制造焦虑——指出风险的同时给出相处之道。

【重要】这份聊天记录包含两个人的对话，每行前面带说话人名字。
{target_instruction}
其他人的发言只作为上下文（用来理解他是在回应什么），绝不能把其他人的话当成他的特征来分析。

使用者（记录主人）对这个人的主观感受：{impression}
（主观感受作为重要参考线索：如果感受与记录证据一致，画像会更笃定；如果冲突，以证据为准但在 reply_to_user 里点出这个反差。）

聊天记录：
{text}

严格输出一个 JSON 对象（不要输出任何其他文字、不要用 markdown 代码块）：
{{
  "target_name": "你蒸馏的对象在记录里的名字",
  "reply_to_user": "蒸馏完后对使用者说的一段话：先接住她的主观感受（她提供了的话），再告诉她记录里看到的和她感觉的一致还是不一致、最该注意什么。口语化，像朋友当面说话，100字以内",
  "profile": {{
    "label": "一句话标签，如：商业黑话型",
    "age_range": "推测年龄段",
    "vibe": "职业与气质推测",
    "traits": ["特征标签，如：掌控欲强", "渴望被请教"],
    "summary": "100字以内的一段话画像"
  }},
  "top_words": [{{"word": "高频词", "count": 5}}],
  "how_he_thinks": ["他的思维逻辑，3-4条"],
  "what_he_cares": ["他真正在意的东西，3-4条"],
  "deep_reading": {{
    "attachment": "依恋类型推测（安全型/焦虑型/回避型/混乱型），附一句依据",
    "fear": "他的核心恐惧（他最怕失去什么/最怕被看成什么）",
    "desire": "他的核心渴望（他最想被怎样对待/最想证明什么）",
    "origin": "可能塑造他的经历线索（从他的措辞和价值观反推，标注是推测）"
  }},
  "trust_score": 62,
  "trust_reason": "可信任度评分理由（0-100，综合言行一致性、有没有画饼/推诿/操控迹象）",
  "intimacy_score": 45,
  "intimacy_reason": "可亲密度评分理由（0-100，他对记录主人的敞开心扉程度、主动分享程度）",
  "dark_side": [
    {{"trait": "他的阴暗面/潜在风险面，如：贬低式打压、试探底线、画饼、情感操控、双面人", "evidence": "聊天记录里的具体表现（引用或转述他的原话）", "danger": "低/中/高"}}
  ],
  "handling": [
    {{"scenario": "面对这种阴暗面的具体场景", "strategy": "怎么相处/怎么接招：既不硬碰硬也不委屈自己的做法", "boundary": "这条边界不能让：他越过哪条线就该后撤"}}
  ],
  "dialectics": [
    {{"word": "他的高频概念", "synonyms": ["近义扩展1", "近义扩展2"], "opposite": "反面/反义词", "question": "围绕这个概念、能激发他表达欲的一个问题"}}
  ],
  "strategies": [
    {{"topic": "话题领域", "answer": "如何回答：接住他的话术方向", "challenge": "适当挑战：不冒犯的小反驳", "ask": "提出问题：一个能让他展开的问题"}}
  ],
  "goal": {{
    "growth": "如何让他觉得你有成长性，一句话",
    "spark": "如何让他觉得你有灵性，一句话"
  }}
}}
top_words 给 15-30 个（count 为文本中出现次数），dark_side 给 2-4 个（没有明显阴暗面就如实只给 1 个并说明），handling 与 dark_side 一一对应，dialectics 给 4-6 个，strategies 给 3-5 个。所有内容用中文。"""


def _extract_json(raw: str) -> dict | None:
    """从 LLM 输出中提取第一个 JSON 对象（容忍前后废话与代码块）。"""
    raw = raw.strip()
    raw = re.sub(r"^```(?:json)?|```$", "", raw, flags=re.MULTILINE).strip()
    start, end = raw.find("{"), raw.rfind("}")
    if start == -1 or end <= start:
        return None
    try:
        return json.loads(raw[start : end + 1])
    except json.JSONDecodeError:
        return None


async def _complete(provider: "LLMProvider", prompt: str) -> str:
    out = ""
    async for delta in provider.chat_stream([{"role": "user", "content": prompt}]):
        out += delta
    return out


_REPAIR_TMPL = """下面这段文本本应是一个 JSON 对象，但存在语法错误（如引号不配对、多余逗号、非法转义）。
请修正为严格合法的 JSON 并只输出这个 JSON 对象，不要输出任何其他文字，不要改动其中文字内容的含义：

{broken}"""


async def _complete_json(provider: "LLMProvider", prompt: str, fail_msg: str) -> dict:
    """补全 → 提取 JSON；失败则让模型自我修复一次，再失败则重试一次。"""
    raw = await _complete(provider, prompt)
    data = _extract_json(raw)
    if data is None:
        data = _extract_json(await _complete(provider, _REPAIR_TMPL.format(broken=raw[:12000])))
    if data is None:  # 自我修复也不行，重新生成一次
        data = _extract_json(await _complete(provider, prompt))
    return data or {"error": fail_msg}


async def respond(
    provider: "LLMProvider",
    question: str,
    background: str = "",
    goal: str = "",
    depth: str = "标准",
    tone: str = "自然手打感",
) -> dict:
    """答疑回应台：对方的话 → 可直接发送的回复 + 判断依据。"""
    prompt = _RESPOND_TMPL.format(
        question=question[:3000],
        background=background[:500] or "未提供",
        goal=goal[:500] or "未提供",
        depth=depth,
        tone=tone,
    )
    return await _complete_json(provider, prompt, "AI 没给出有效结果，换个说法再试一次")


async def distill(provider: "LLMProvider", text: str, target: str = "", impression: str = "") -> dict:
    """人物蒸馏器：聊天记录 → 可对话的认知模型。target 指定只蒸馏谁；impression 是使用者的主观感受。"""
    target = target.strip()[:20]
    if target:
        target_instruction = f'请只蒸馏「{target}」这个人——只分析 TA 的发言来构建画像、高频词、思维方式和阴暗面。'
    else:
        target_instruction = "使用者在记录里通常发言较少、以倾听为主。请自动识别并只蒸馏「另一个主要说话人」（不是记录主人的那位），只分析 TA 的发言。"
    prompt = _DISTILL_TMPL.format(
        text=text[:8000],
        target_instruction=target_instruction,
        impression=impression.strip()[:500] or "未提供",
    )
    return await _complete_json(provider, prompt, "AI 没给出有效结果，聊天记录再多给一点试试")


_MERGE_TMPL = """你要把同一个人的两份人物画像合并成一份更完整的画像。
「旧画像」来自之前的聊天记录，「新切面」来自最新的聊天记录。
合并原则：
- 新切面补足了旧画像看不到的面（比如旧记录里他温和，新记录里他会骂人——两面都要保留，人都是多面的）
- 有冲突时不要二选一，写成"在 A 情境下…，在 B 情境下…"
- 阴暗面、高频词、策略库取两份的并集并去重，证据保留最具体的
- 信任度和可亲密度重新综合评定（新证据权重略高）
- summary 重写为融合后的整体画像，profile.label 可以更精准

旧画像：
{old}

新切面：
{new}

严格输出合并后的完整 JSON（结构与新切面完全一致，不要输出任何其他文字、不要用 markdown 代码块）。"""


async def merge_persona(provider: "LLMProvider", old: dict, new: dict) -> dict:
    """合并同一个人的新旧画像，返回合并结果（失败则退回新切面）。"""
    prompt = _MERGE_TMPL.format(
        old=json.dumps(old, ensure_ascii=False)[:6000],
        new=json.dumps(new, ensure_ascii=False)[:6000],
    )
    data = _extract_json(await _complete(provider, prompt))
    if data is None:
        raw2 = await _complete(provider, prompt)
        data = _extract_json(raw2) or _extract_json(await _complete(provider, _REPAIR_TMPL.format(broken=raw2[:12000])))
    return data or new


_ADVICE_TMPL = """你是使用者的好兄弟，说话直接、接地气、真为她好，不端着不讲大道理。
这是她身边人物的档案摘要（含 AI 蒸馏出的画像、信任度、亲密度、阴暗面）：

{people}

请以好兄弟的口吻给她一份建议，严格输出 JSON（不要其他文字、不要代码块）：
{{
  "overview": "对她整个关系网的总体观察，2-3句，像酒后掏心窝子的话",
  "watch_out": [{{"name": "名字", "reason": "要提防他什么，一句话说透"}}],
  "cherish": [{{"name": "名字", "reason": "为什么值得深交，一句话"}}],
  "action": "最近最该做的一件事，具体可执行，一句话"
}}
watch_out 和 cherish 各 1-3 人，宁可少说也不硬凑。所有内容用中文。"""


async def advice(provider: "LLMProvider", people: list[dict]) -> dict:
    """好兄弟建议：基于全部人物档案给出关系网建议。"""
    digest = [
        {
            "name": p["name"],
            "label": p.get("label", ""),
            "trust": p["trust_score"],
            "intimacy": p["intimacy_score"],
            "danger": p.get("top_danger"),
            "summary": p.get("summary", "")[:120],
        }
        for p in people
    ]
    prompt = _ADVICE_TMPL.format(people=json.dumps(digest, ensure_ascii=False))
    return await _complete_json(provider, prompt, "兄弟今天有点词穷，等下再问我一次")
