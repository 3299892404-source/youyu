# -*- coding: utf-8 -*-
"""
集中配置：路径、模型名、分块与抓取参数。
改这里即可调整整套 RAG 行为，其他模块不要硬编码。
"""
from pathlib import Path

# ---------- 路径 ----------
BASE_DIR = Path(__file__).resolve().parent
MD_DIR = BASE_DIR / "docs"            #  markdown 知识库目录（把 .md 放这里，支持子目录）
CHROMA_DIR = BASE_DIR / "chroma_db"   # 向量库持久化目录
CACHE_DIR = BASE_DIR / "fetch_cache"  # 网页抓取缓存目录
STATE_FILE = BASE_DIR / "ingest_state.json"  # 增量更新状态（文件哈希记录）

# ---------- 模型（Ollama） ----------
EMBED_MODEL = "bge-m3"        # 嵌入模型：多语言、中文强
LLM_MODEL = "qwen2.5:3b"      # 本地问答模型；有独显可改 qwen2.5:7b
OLLAMA_HOST = "http://localhost:11434"

# ---------- 分块 ----------
CHUNK_SIZE = 500        # 每块最大字符数
CHUNK_OVERLAP = 80      # 块间重叠字符数

# ---------- 向量库 ----------
COLLECTION_NAME = "zsk_rag"
EMBED_BATCH = 32        # 批量嵌入大小

# ---------- 网页抓取 ----------
FETCH_ENABLED = True        # 是否抓取 md 中书签链接正文
FETCH_CONCURRENCY = 8       # 并发抓取线程数
FETCH_TIMEOUT = 15          # 单次请求超时（秒）
FETCH_RETRIES = 2           # 失败重试次数
FETCH_MAX_CHARS = 8000      # 每页正文截断长度
USER_AGENT = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
    "AppleWebKit/537.36 (KHTML, like Gecko) "
    "Chrome/124.0 Safari/537.36"
)

# ---------- 检索 ----------
TOP_K = 5               # query/ask 默认返回条数

# ---------- 知识模块（目录名 -> 元数据 module 值） ----------
MODULES = {
    "00_焦虑产物池": "inbox",
    "01_心理学与情绪管理": "psychology",
    "02_主播成长体系": "streamer",
    "03_团队与管理": "management",
    "04_识人识事与防骗": "anti-fraud",
    "05_个人成长与认知升级": "growth",
}
INBOX_DIR = "00_焦虑产物池"   # 快速捕捉的落点

# ---------- 游戏化等级（总字数阈值 -> 称号） ----------
LEVELS = [
    (1_000_000, "Lv.6 大海"),
    (400_000, "Lv.5 江河"),
    (150_000, "Lv.4 汇流"),
    (50_000, "Lv.3 成溪"),
    (10_000, "Lv.2 蓄能"),
    (1_000, "Lv.1 火种"),
    (0, "Lv.0 未点燃"),
]
