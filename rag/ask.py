# -*- coding: utf-8 -*-
"""
基于本地模型（Ollama Qwen2.5:3b）的 RAG 问答。

流程：检索 top-k -> 拼上下文 -> 本地模型流式生成。

用法：
    python ask.py "你的问题"
    python ask.py "你的问题" -k 6
    python ask.py              # 交互模式
"""
import argparse
import sys

import ollama

import config
from query import search

PROMPT_TEMPLATE = """你是一个严谨的问答助手。请仅根据下面的参考资料回答问题；\
资料中没有的信息请明确说"根据现有资料无法回答"，不要编造。

【参考资料】
{context}

【问题】
{question}

【回答】"""


def build_context(hits: list[dict], max_chars: int = 4000) -> str:
    parts, used = [], 0
    for i, h in enumerate(hits, 1):
        seg = f"[{i}] (来源: {h['source']})\n{h['text']}"
        if used + len(seg) > max_chars:
            break
        parts.append(seg)
        used += len(seg)
    return "\n\n".join(parts)


def ask(question: str, top_k: int = None, module: str = None) -> str:
    hits = search(question, top_k or config.TOP_K, module=module)
    if not hits:
        print("未检索到相关资料，请先运行 ingest.py 建索引")
        return ""
    context = build_context(hits)
    prompt = PROMPT_TEMPLATE.format(context=context, question=question)

    print("\n----- 检索到的来源 -----")
    for i, h in enumerate(hits, 1):
        print(f"[{i}] {h['score']} | {h['source']}")
    print("\n----- 回答 -----")

    answer = ""
    stream = ollama.chat(
        model=config.LLM_MODEL,
        messages=[{"role": "user", "content": prompt}],
        stream=True,
    )
    for part in stream:
        token = part["message"]["content"]
        print(token, end="", flush=True)
        answer += token
    print()
    return answer


def main():
    ap = argparse.ArgumentParser(description="本地 RAG 问答")
    ap.add_argument("question", nargs="?", help="问题（缺省进入交互模式）")
    ap.add_argument("-k", type=int, default=config.TOP_K, help="检索条数")
    ap.add_argument("-m", "--module", default=None,
                    help="按模块过滤: inbox/psychology/streamer/management/anti-fraud/growth")
    args = ap.parse_args()

    if args.question:
        ask(args.question, args.k, module=args.module)
        return
    print("交互问答模式，输入 q 退出")
    while True:
        try:
            q = input("\n> ").strip()
        except (EOFError, KeyboardInterrupt):
            break
        if q.lower() in ("q", "quit", "exit"):
            break
        if q:
            ask(q, args.k, module=args.module)


if __name__ == "__main__":
    sys.exit(main())
