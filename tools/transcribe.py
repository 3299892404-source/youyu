"""音频转文字（增量写入版）— faster-whisper
用法: python transcribe.py <音频路径> <输出txt路径> [--append]
"""
import sys, os
os.environ.setdefault("HF_ENDPOINT", "https://hf-mirror.com")
os.environ["HF_HUB_DISABLE_XET"] = "1"
from faster_whisper import WhisperModel

def main():
    src = sys.argv[1]
    out = sys.argv[2]
    append = "--append" in sys.argv
    model = WhisperModel("small", device="cpu", compute_type="int8")
    segments, info = model.transcribe(src, language="zh", beam_size=5, vad_filter=True)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    with open(out, "a" if append else "w", encoding="utf-8") as f:
        for seg in segments:
            line = seg.text.strip()
            f.write(line + "\n")
            f.flush()
            print(f"[{seg.start:7.1f}s] {line}", flush=True)
    print(f"DONE {os.path.basename(src)} ({info.duration:.0f}s)")

if __name__ == "__main__":
    main()
