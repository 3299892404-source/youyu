# -*- coding: utf-8 -*-
"""
链接抽取 + URL 清洗 + 网页抓取 + 本地缓存。

- extract_links(text): 从 markdown 文本中抽出 http(s) 链接
- clean_url(url): 去掉 utm 等追踪参数、末尾标点
- fetch_many(urls): 并发抓取（trafilatura 优先，正则兜底），带重试与磁盘缓存
"""
import hashlib
import json
import re
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
from urllib.parse import parse_qsl, urlencode, urlparse, urlunparse

import requests

import config

# markdown 链接 [x](url) 与裸 URL
_MD_LINK_RE = re.compile(r"\[[^\]]*\]\((https?://[^)\s]+)\)")
_BARE_URL_RE = re.compile(r"(?<![\)(\]])(https?://[^\s<>\)\"']+)")

# 需要剔除的追踪参数
_TRACK_PARAMS = {
    "utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content",
    "fbclid", "gclid", "spm", "ref", "source",
}

_TRAILING_PUNCT = ".,;:!?)]}>'\"，。；：！？）】》"


def extract_links(text: str) -> list[str]:
    """从 markdown 文本抽取所有 http(s) 链接，去重并保持顺序。"""
    urls = _MD_LINK_RE.findall(text)
    urls += _BARE_URL_RE.findall(text)
    seen, out = set(), []
    for u in urls:
        u = clean_url(u)
        if u and u not in seen:
            seen.add(u)
            out.append(u)
    return out


def clean_url(url: str) -> str:
    """去掉末尾误捕获的标点、剔除追踪参数。"""
    url = url.rstrip(_TRAILING_PUNCT)
    try:
        p = urlparse(url)
        if p.scheme not in ("http", "https") or not p.netloc:
            return ""
        qs = [(k, v) for k, v in parse_qsl(p.query) if k.lower() not in _TRACK_PARAMS]
        return urlunparse((p.scheme, p.netloc.lower(), p.path, "", urlencode(qs), ""))
    except Exception:
        return ""


def _cache_path(url: str) -> Path:
    h = hashlib.sha1(url.encode("utf-8")).hexdigest()
    return config.CACHE_DIR / f"{h}.json"


def _extract_main_text(html: str) -> str:
    """trafilatura 抽取正文，失败则用正则兜底去标签。"""
    try:
        import trafilatura
        text = trafilatura.extract(html, include_comments=False, include_tables=True)
        if text and len(text.strip()) > 50:
            return text.strip()
    except Exception:
        pass
    # 正则兜底：去 script/style/标签
    html = re.sub(r"(?is)<(script|style|noscript)[^>]*>.*?</\1>", " ", html)
    text = re.sub(r"(?s)<[^>]+>", " ", html)
    text = re.sub(r"\s+", " ", text).strip()
    return text


def fetch_one(url: str, use_cache: bool = True) -> dict:
    """抓取单个 URL，返回 {url, ok, text, from_cache, error}。"""
    cp = _cache_path(url)
    if use_cache and cp.exists():
        try:
            data = json.loads(cp.read_text(encoding="utf-8"))
            data["from_cache"] = True
            return data
        except Exception:
            pass

    result = {"url": url, "ok": False, "text": "", "from_cache": False, "error": ""}
    headers = {"User-Agent": config.USER_AGENT}
    for attempt in range(config.FETCH_RETRIES + 1):
        try:
            resp = requests.get(url, headers=headers, timeout=config.FETCH_TIMEOUT)
            if resp.status_code != 200:
                result["error"] = f"HTTP {resp.status_code}"
                continue
            text = _extract_main_text(resp.text)
            if not text:
                result["error"] = "empty content"
                continue
            result["ok"] = True
            result["text"] = text[: config.FETCH_MAX_CHARS]
            result["error"] = ""
            break
        except Exception as e:  # noqa: BLE001
            result["error"] = f"{type(e).__name__}: {e}"
            time.sleep(1 + attempt)

    if result["ok"]:
        try:
            config.CACHE_DIR.mkdir(parents=True, exist_ok=True)
            cp.write_text(json.dumps(result, ensure_ascii=False), encoding="utf-8")
        except Exception:
            pass
    return result


def fetch_many(urls: list[str], use_cache: bool = True,
               concurrency: int | None = None) -> list[dict]:
    """并发抓取多个 URL，返回结果列表（顺序与输入一致）。"""
    if not urls:
        return []
    conc = concurrency or config.FETCH_CONCURRENCY
    results: dict[str, dict] = {}
    with ThreadPoolExecutor(max_workers=conc) as pool:
        futs = {pool.submit(fetch_one, u, use_cache): u for u in urls}
        done = 0
        for fut in as_completed(futs):
            u = futs[fut]
            try:
                results[u] = fut.result()
            except Exception as e:  # noqa: BLE001
                results[u] = {"url": u, "ok": False, "text": "",
                              "from_cache": False, "error": str(e)}
            done += 1
            r = results[u]
            tag = "缓存" if r.get("from_cache") else ("成功" if r["ok"] else "失败")
            print(f"  [{done}/{len(urls)}] {tag} {u}")
    return [results[u] for u in urls]
