# 向量检索与 RAG 笔记

## 什么是 RAG

RAG（Retrieval-Augmented Generation，检索增强生成）是一种把外部知识库检索结果
注入到大模型提示词中的技术。它可以显著减少模型幻觉，让回答有可追溯的来源。

典型流程：文档分块 -> 嵌入向量化 -> 存入向量数据库 -> 查询时检索 top-k ->
拼接上下文 -> 交给 LLM 生成答案。

## 向量库选型

Chroma 是文件级持久化的嵌入式向量库，免服务端、零运维，适合个人知识库场景。
生产环境可考虑 Qdrant、Milvus、pgvector。

## 嵌入模型

bge-m3 是智源开源的多语言嵌入模型，中文效果好，支持长文本，
可以通过 Ollama 一键拉取后离线使用。

## 参考资料

- [Chroma 官方文档](https://docs.trychroma.com/)
- [Ollama 官网](https://ollama.com/)
- bge-m3 模型页: https://ollama.com/library/bge-m3?utm_source=tracking
