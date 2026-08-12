# -*- coding: utf-8 -*-
"""
知识库成长统计（游戏化：让"知识库在成长"看得见）。

统计各模块文档数/字数、总字数等级、SOP 沉淀数、今日捕捉数。
如果向量库已建，顺带显示 chunk 总数。

用法：
    python stats.py
"""
import re
import sys
from datetime import datetime
from pathlib import Path

import config

_TAG_RE = re.compile(r"`#([^`]+)`")


def count_chars(path: Path) -> int:
    """统计正文字数（去掉 frontmatter 与空白）。"""
    text = path.read_text(encoding="utf-8", errors="ignore")
    if text.startswith("---"):
        end = text.find("\n---", 3)
        if end != -1:
            text = text[end + 4:]
    return len(re.sub(r"\s+", "", text))


def level_of(total_chars: int) -> tuple[str, str, float]:
    """返回 (当前等级称号, 下一等级称号, 到下一级进度 0-1)。"""
    thresholds = sorted(config.LEVELS)  # 按阈值升序
    cur = thresholds[0]
    nxt = None
    for i, (th, name) in enumerate(thresholds):
        if total_chars >= th:
            cur = (th, name)
            nxt = thresholds[i + 1] if i + 1 < len(thresholds) else None
    if not nxt:
        return cur[1], "已满级", 1.0
    progress = (total_chars - cur[0]) / (nxt[0] - cur[0])
    return cur[1], nxt[1], min(max(progress, 0.0), 1.0)


def progress_bar(ratio: float, width: int = 30) -> str:
    filled = int(width * ratio)
    return "█" * filled + "░" * (width - filled)


def main():
    if not config.MD_DIR.exists():
        print("docs 目录不存在，还没有任何积累。")
        return

    total_chars = 0
    total_files = 0
    sop_count = 0
    rows = []

    for dir_name, module in config.MODULES.items():
        d = config.MD_DIR / dir_name
        files = list(d.rglob("*.md")) if d.exists() else []
        files = [f for f in files if f.name != "_说明.md"]
        chars = sum(count_chars(f) for f in files)
        sops = sum(1 for f in files
                   if "status: SOP" in f.read_text(encoding="utf-8", errors="ignore"))
        rows.append((dir_name, len(files), chars, sops))
        total_files += len(files)
        total_chars += chars
        sop_count += sops

    # 今日捕捉
    today = config.MD_DIR / config.INBOX_DIR / f"{datetime.now():%Y-%m-%d}.md"
    today_n = 0
    if today.exists():
        today_n = today.read_text(encoding="utf-8").count("\n- **")

    lv, next_lv, ratio = level_of(total_chars)

    print("=" * 56)
    print(f"  知识库等级: {lv}")
    print(f"  总字数 {total_chars:,} | 文档 {total_files} 篇 | SOP 沉淀 {sop_count} 篇")
    if today_n:
        print(f"  🔥 今日已捕捉 {today_n} 条焦虑产物")
    print(f"  下一级 [{next_lv}] {progress_bar(ratio)} {ratio * 100:.1f}%")
    print("=" * 56)
    print(f"{'模块':<14}{'文档':>4}{'字数':>10}{'SOP':>5}")
    print("-" * 56)
    for name, nf, ch, sops in rows:
        bar = progress_bar(ch / max(total_chars, 1), 12)
        print(f"{name:<14}{nf:>4}{ch:>10,}{sops:>5}  {bar}")
    print("-" * 56)

    # 向量库状态（如果已建索引）
    try:
        import chromadb
        client = chromadb.PersistentClient(path=str(config.CHROMA_DIR))
        col = client.get_collection(config.COLLECTION_NAME)
        print(f"向量库: {col.count()} chunks 已索引")
    except Exception:
        print("向量库: 未建立（待 Ollama 启动后运行 python ingest.py）")

    print("\n每一次捕捉、每一篇蒸馏，都在让它变得更强。")


if __name__ == "__main__":
    sys.exit(main())
