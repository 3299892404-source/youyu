"""抖音视频抓取器 — 通过 WebBridge 借浏览器登录态
用法: python douyin_fetch.py <短链接> <输出mp4路径>
"""
import json, sys, time, urllib.request

DAEMON = "http://127.0.0.1:10086/command"
SESSION = "douyin-distill"
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"

def cmd(action, args):
    body = json.dumps({"action": action, "args": args, "session": SESSION}).encode()
    req = urllib.request.Request(DAEMON, data=body, headers={"Content-Type": "application/json"})
    return json.load(urllib.request.urlopen(req, timeout=60))

def main():
    url, out = sys.argv[1], sys.argv[2]
    cmd("navigate", {"url": url, "newTab": False})
    time.sleep(3)
    try:
        cmd("evaluate", {"code": "(()=>{const v=document.querySelector('video');if(v){v.muted=true;v.play()}return 'ok'})()"})
    except Exception:
        pass
    data = {}
    for _ in range(5):
        time.sleep(4)
        code = ("(()=>{"
                "let au='';"
                "performance.getEntriesByType('resource').forEach(r=>{if(!au&&r.name.includes('media-audio'))au=r.name});"
                "if(au)return JSON.stringify({src:au,title:document.title,kind:'audio'});"
                "const s=[];"
                "document.querySelectorAll('video source').forEach(e=>{if(e.src&&e.src.startsWith('http'))s.push(e.src)});"
                "const v=document.querySelector('video');"
                "if(v&&v.src&&v.src.startsWith('http'))s.push(v.src);"
                "if(v&&v.currentSrc&&v.currentSrc.startsWith('http'))s.push(v.currentSrc);"
                "return JSON.stringify({src:s[0]||'',title:document.title,kind:'mux'})})()")
        r = cmd("evaluate", {"code": code})
        data = json.loads(r["data"]["value"])
        if data.get("src"):
            break
    if not data.get("src"):
        print("FAIL no video src")
        sys.exit(1)
    req = urllib.request.Request(data["src"], headers={"User-Agent": UA, "Referer": "https://www.douyin.com/"})
    with urllib.request.urlopen(req, timeout=180) as resp, open(out, "wb") as f:
        f.write(resp.read())
    print(f"OK {out} <- {data.get('title','')[:40]}")

if __name__ == "__main__":
    main()
