"""应用配置：从 .env 读取，全部有安全默认值。"""
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

BASE_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=BASE_DIR / ".env", env_file_encoding="utf-8", extra="ignore")

    # LLM
    llm_provider: str = "mock"  # mock | openai
    llm_base_url: str = "https://api.deepseek.com/v1"
    llm_api_key: str = ""
    llm_model: str = "deepseek-chat"

    # 服务
    host: str = "127.0.0.1"
    port: int = 8000

    # 存储
    database_path: str = str(BASE_DIR / "data" / "companion.db")

    # Embedding（RAG 向量化，可选；不配置则用本地 bigram 向量）
    embed_base_url: str = "https://api.openai.com/v1"
    embed_api_key: str = ""
    embed_model: str = "text-embedding-3-small"


settings = Settings()
