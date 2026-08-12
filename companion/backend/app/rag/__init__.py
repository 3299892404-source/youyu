"""RAG 检索层：可插拔向量化 + 知识库相关条目召回。"""
from .embedder import Embedder, create_embedder
from .retriever import retrieve, related

__all__ = ["Embedder", "create_embedder", "retrieve", "related"]
