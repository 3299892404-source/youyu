# -*- coding: utf-8 -*-
"""
语义检索 CLI。

用法：
    python query.py "你的问题"
    python query.py "你的问题" -k 8
    python query.py            # 进入交互模式
"""
import argparse
import sys

import chromadb
import ollama

import config


def search(query: str, top_k: int = None, module: str = None) -> list[dict]:
    top_k = top_k or config.TOP_K
    client = chromadb.PersistentClient(path=str(config.CHROMA_DIR))
    try:
        collection = client.get_collection(config.COLLECTION_NAME)
    except Exception:
        print("向量库不存在，请先运行: python ingest.py")
        return []
    vec = ollama.embed(model=config.EMBED_MODEL, input=[query])["embeddings"][0]
    kwargs = {}
    if module:
        kwargs["where"] = {"module": module}
    res = collection.query(query_embeddings=[vec], n_results=top_k,
                           include=["documents", "metadatas", "distances"],
                           **kwargs)
    hits = []
    for doc, meta, dist in zip(res["documents"][0], res["metadatas"][0],
                               res["distances"][0]):
        hits.append({
            "text": doc,
            "source": meta.get("source", "?"),
            "kind": meta.get("kind", "?"),
            "module": meta.get("module", "?"),
            "score": round(1 - dist, 4),  # cosine 距离 -> 相似度
        })
    return hits


def print_hits(query: str, hits: list[dict]):
    print(f"\n查询: {query}")
    print("=" * 60)
    if not hits:
        print("无结果")
        return
    for i, h in enumerate(hits, 1):
        preview = h["text"].replace("\n", " ")[:200]
        print(f"\n[{i}] 相似度 {h['score']} | {h['module']} | {h['kind']} | {h['source']}")
        print(f"    {preview}")


def main():
    ap = argparse.ArgumentParser(description="语义检索")
    ap.add_argument("query", nargs="?", help="查询文本（缺省进入交互模式）")
    ap.add_argument("-k", type=int, default=config.TOP_K, help="返回条数")
    ap.add_argument("-m", "--module", default=None,
                    help="按模块过滤: inbox/psychology/streamer/management/anti-fraud/growth")
    args = ap.parse_args()

    if args.query:
        print_hits(args.query, search(args.query, args.k, args.module))
        return
    # 交互模式
    print("交互检索模式，输入 q 退出")
    while True:
        try:
            q = input("\n> ").strip()
        except (EOFError, KeyboardInterrupt):
            break
        if q.lower() in ("q", "quit", "exit"):
            break
        if q:
            print_hits(q, search(q, args.k, args.module))


if __name__ == "__main__":
    sys.exit(main())
