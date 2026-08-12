# -*- coding: utf-8 -*-
"""
建索引（支持增量更新）：
扫描 docs/ 下 md -> 分块 -> (可选) 抓取书签正文 -> bge-m3 嵌入 -> 写入 Chroma。

增量逻辑：
- 用 ingest_state.json 记录每个 md 文件的内容哈希；
- 新增/变化的文件：先删除旧 chunk 再写入新 chunk；
- 未变化文件直接跳过；
- --prune 可清理已删除文件的向量。

用法：
    python ingest.py            # 增量更新
    python ingest.py --full     # 全量重建
    python ingest.py --prune    # 增量 + 清理已删除文件
    python ingest.py --no-fetch # 不抓取书签链接正文
"""
import argparse
import hashlib
import json
import sys
import time
from pathlib import Path

import chromadb
import ollama

import config
import fetch as fetch_mod


# ---------- 分块 ----------
def chunk_text(text: str, size: int = None, overlap: int = None) -> list[str]:
    """按段落优先切分，超长段落硬切，块间保留重叠。"""
    size = size or config.CHUNK_SIZE
    overlap = overlap or config.CHUNK_OVERLAP
    text = text.strip()
    if not text:
        return []
    chunks, buf = [], ""
    for para in text.split("\n"):
        para = para.strip()
        if not para:
            continue
        if len(buf) + len(para) + 1 <= size:
            buf = f"{buf}\n{para}" if buf else para
        else:
            if buf:
                chunks.append(buf)
            # 单段超长 -> 硬切
            while len(para) > size:
                chunks.append(para[:size])
                para = para[size - overlap:]
            buf = para
    if buf:
        chunks.append(buf)
    # 块间重叠（前缀接续上一块尾部）
    if overlap > 0 and len(chunks) > 1:
        merged = [chunks[0]]
        for i in range(1, len(chunks)):
            tail = chunks[i - 1][-overlap:]
            merged.append((tail + "\n" + chunks[i])[: size + overlap])
        chunks = merged
    return chunks


# ---------- 嵌入 ----------
def embed_texts(texts: list[str]) -> list[list[float]]:
    """调用 Ollama bge-m3 批量嵌入。"""
    vectors = []
    for i in range(0, len(texts), config.EMBED_BATCH):
        batch = texts[i: i + config.EMBED_BATCH]
        resp = ollama.embed(model=config.EMBED_MODEL, input=batch)
        vectors.extend(resp["embeddings"])
    return vectors


# ---------- 状态（增量） ----------
def load_state() -> dict:
    if config.STATE_FILE.exists():
        try:
            return json.loads(config.STATE_FILE.read_text(encoding="utf-8"))
        except Exception:
            return {}
    return {}


def save_state(state: dict):
    config.STATE_FILE.write_text(
        json.dumps(state, ensure_ascii=False, indent=2), encoding="utf-8")


def file_hash(path: Path) -> str:
    return hashlib.sha1(path.read_bytes()).hexdigest()


# ---------- 元数据：模块 + frontmatter 标签 ----------
def parse_frontmatter(text: str) -> tuple[dict, str]:
    """解析文档头部 --- ... --- 中的 tags / status，返回 (meta, 正文)。"""
    meta: dict = {}
    if not text.startswith("---"):
        return meta, text
    end = text.find("\n---", 3)
    if end == -1:
        return meta, text
    for line in text[3:end].strip().splitlines():
        if ":" not in line:
            continue
        key, _, val = line.partition(":")
        key, val = key.strip().lower(), val.strip()
        if key == "tags":
            meta["tags"] = ",".join(
                t.strip() for t in val.strip("[]").split(",") if t.strip())
        elif key == "status":
            meta["status"] = val
    return meta, text[end + 4:].strip()


def module_of(path: Path) -> str:
    """根据文件所在目录推断知识模块。"""
    try:
        top = path.relative_to(config.MD_DIR).parts[0]
    except (ValueError, IndexError):
        return "misc"
    return config.MODULES.get(top, "misc")


# ---------- 主流程 ----------
def scan_md_files() -> list[Path]:
    if not config.MD_DIR.exists():
        return []
    return sorted(config.MD_DIR.rglob("*.md"))


def delete_by_source(collection, source: str):
    """删除某来源（md 文件或 URL）的全部 chunk。"""
    try:
        collection.delete(where={"source": source})
    except Exception:
        pass


def ingest_file(collection, path: Path, do_fetch: bool) -> int:
    """处理单个 md 文件：分块 + 抓书签 + 嵌入 + 入库。返回写入 chunk 数。"""
    rel = str(path.relative_to(config.BASE_DIR))
    raw = path.read_text(encoding="utf-8", errors="ignore")
    fm, text = parse_frontmatter(raw)
    module = module_of(path)
    base_meta = {"module": module,
                 "tags": fm.get("tags", ""),
                 "status": fm.get("status", "")}
    docs, metas, ids = [], [], []

    # 1) md 正文分块
    fhash = file_hash(path)
    for i, chunk in enumerate(chunk_text(text)):
        docs.append(chunk)
        metas.append({"source": rel, "kind": "md", "chunk": i, "hash": fhash,
                      **base_meta})
        ids.append(f"{fhash}:{i}")

    # 2) 书签链接正文
    if do_fetch and config.FETCH_ENABLED:
        urls = fetch_mod.extract_links(text)
        if urls:
            print(f"  发现 {len(urls)} 个链接，开始抓取")
            for r in fetch_mod.fetch_many(urls):
                if not r["ok"]:
                    continue
                url_hash = hashlib.sha1(r["url"].encode()).hexdigest()[:12]
                for j, chunk in enumerate(chunk_text(r["text"])):
                    docs.append(chunk)
                    metas.append({"source": r["url"], "kind": "web",
                                  "chunk": j, "from_md": rel,
                                  "module": module, "tags": "", "status": ""})
                    ids.append(f"web:{url_hash}:{j}")

    if not docs:
        return 0

    # 3) 嵌入 + 写入（先删旧数据保证幂等）
    delete_by_source(collection, rel)
    vectors = embed_texts(docs)
    # web chunk 可能跨文件重复，upsert 即可
    collection.upsert(ids=ids, documents=docs, metadatas=metas, embeddings=vectors)
    return len(docs)


def main():
    ap = argparse.ArgumentParser(description="RAG 建索引（增量）")
    ap.add_argument("--full", action="store_true", help="全量重建")
    ap.add_argument("--prune", action="store_true", help="清理已删除 md 的向量")
    ap.add_argument("--no-fetch", action="store_true", help="不抓取书签链接正文")
    args = ap.parse_args()

    t0 = time.time()
    client = chromadb.PersistentClient(path=str(config.CHROMA_DIR))
    if args.full:
        try:
            client.delete_collection(config.COLLECTION_NAME)
            print("已清空旧索引（全量重建）")
        except Exception:
            pass
        save_state({})
    collection = client.get_or_create_collection(
        name=config.COLLECTION_NAME, metadata={"hnsw:space": "cosine"})

    files = scan_md_files()
    if not files:
        print(f"未找到 md 文件，请把 .md 放入 {config.MD_DIR}")
        return
    print(f"扫描到 {len(files)} 个 md 文件")

    state = {} if args.full else load_state()
    new_state = dict(state)
    added = updated = skipped = 0

    for path in files:
        rel = str(path.relative_to(config.BASE_DIR))
        fhash = file_hash(path)
        if state.get(rel) == fhash:
            skipped += 1
            continue
        is_new = rel not in state
        print(f"{'新增' if is_new else '更新'}: {rel}")
        n = ingest_file(collection, path, do_fetch=not args.no_fetch)
        print(f"  写入 {n} 个 chunk")
        new_state[rel] = fhash
        added += is_new
        updated += (not is_new)

    # 清理已删除文件
    pruned = 0
    if args.prune:
        current = {str(p.relative_to(config.BASE_DIR)) for p in files}
        for rel in list(new_state):
            if rel not in current:
                print(f"清理已删除文件: {rel}")
                delete_by_source(collection, rel)
                del new_state[rel]
                pruned += 1

    save_state(new_state)
    total = collection.count()
    print("\n===== 完成 =====")
    print(f"新增 {added} | 更新 {updated} | 跳过 {skipped} | 清理 {pruned}")
    print(f"向量库总 chunk 数: {total}")
    print(f"耗时 {time.time() - t0:.1f}s")


if __name__ == "__main__":
    sys.exit(main())
