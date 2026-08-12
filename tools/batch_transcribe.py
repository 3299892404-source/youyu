"""批量转写一个目录里的分段音频（模型只加载一次）
用法: python batch_transcribe.py <分段目录> <输出txt> <起始序号> <结束序号>  （序号从1开始，含两端）
"""
import sys, os, glob
os.environ.setdefault("HF_ENDPOINT", "https://hf-mirror.com")
os.environ["HF_HUB_DISABLE_XET"] = "1"
from faster_whisper import WhisperModel

def main():
    segdir, out, start, end = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
    files = sorted(glob.glob(os.path.join(segdir, "s_*.m4a")))
    todo = files[start-1:end]
    print(f"本批 {len(todo)} 段: {[os.path.basename(f) for f in todo]}", flush=True)
    model = WhisperModel("small", device="cpu", compute_type="int8")
    os.makedirs(os.path.dirname(out), exist_ok=True)
    with open(out, "a", encoding="utf-8") as f:
        for path in todo:
            segments, info = model.transcribe(path, language="zh", beam_size=5, vad_filter=True)
            for seg in segments:
                f.write(seg.text.strip() + "\n")
            f.flush()
            print(f"DONE {os.path.basename(path)}", flush=True)

if __name__ == "__main__":
    main()
