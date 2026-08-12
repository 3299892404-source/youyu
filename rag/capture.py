# -*- coding: utf-8 -*-
"""
快速捕捉（Phase 1 核心：焦虑有处可写）。

脑中一有念头，10 秒内记下来——不分类、不修饰、零门槛。
内容自动追加到 docs/00_焦虑产物池/YYYY-MM-DD.md，带时间戳。

用法：
    python capture.py "凌晨三点想到：主播流失的本质是意义感断裂"
    python capture.py            # 交互模式，逐行输入，空行退出
    python capture.py -t 灵感 "可以加标签的内容"
"""
import argparse
import sys
from datetime import datetime
from pathlib import Path

import config


def capture(text: str, tags: str = "") -> Path:
    now = datetime.now()
    day_file = config.MD_DIR / config.INBOX_DIR / f"{now:%Y-%m-%d}.md"
    day_file.parent.mkdir(parents=True, exist_ok=True)

    if not day_file.exists():
        day_file.write_text(
            f"---\ntags: [产物池]\nstatus: 草稿\n---\n\n# {now:%Y-%m-%d} 产物池\n",
            encoding="utf-8")

    tag_str = ""
    if tags:
        tag_str = " " + " ".join(f"`#{t.strip()}`" for t in tags.split(",") if t.strip())
    entry = f"\n- **{now:%H:%M}**{tag_str} {text.strip()}\n"
    with day_file.open("a", encoding="utf-8") as f:
        f.write(entry)
    return day_file


def main():
    ap = argparse.ArgumentParser(description="快速捕捉焦虑产物/灵感")
    ap.add_argument("text", nargs="?", help="要记录的内容（缺省进入交互模式）")
    ap.add_argument("-t", "--tags", default="", help="可选标签，逗号分隔")
    args = ap.parse_args()

    if args.text:
        path = capture(args.text, args.tags)
        print(f"✅ 已捕捉 → {path.relative_to(config.BASE_DIR)}")
        print("   大脑可以放下了，它已经被存进燃料仓。")
        return

    print("快速捕捉模式：逐行输入，空行退出。想到什么就写什么。")
    n = 0
    while True:
        try:
            line = input("> ").strip()
        except (EOFError, KeyboardInterrupt):
            break
        if not line:
            break
        path = capture(line, args.tags)
        n += 1
        print(f"  ✅ 已存 ({n})")
    if n:
        print(f"\n共捕捉 {n} 条 → {path.relative_to(config.BASE_DIR)}")
        print("记得抽空跑: python ingest.py  &&  python stats.py")


if __name__ == "__main__":
    sys.exit(main())
