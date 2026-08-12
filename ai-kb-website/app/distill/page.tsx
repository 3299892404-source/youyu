"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ClubBackground } from "@/components/ClubBackground";
import { PersonaProfile, type DistillResult } from "@/components/PersonaProfile";
import { getToken, getUser, type AuthUser } from "@/lib/auth";

const API_BASE = "http://127.0.0.1:8000";
const ACCEPT = ".txt,.md,.csv,.json,.html";

export default function DistillPage() {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [text, setText] = useState("");
  const [target, setTarget] = useState("");
  const [impression, setImpression] = useState("");
  const [fileName, setFileName] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<DistillResult | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const u = getUser();
    if (!u) {
      router.replace("/welcome");
      return;
    }
    setUser(u);
  }, [router]);

  /** 读取上传的聊天记录文件（纯文本类格式）塞进输入框 */
  const handleFile = (f: File | undefined) => {
    if (!f) return;
    if (f.size > 512 * 1024) {
      setResult({ error: "文件太大啦，先截取一段 500KB 以内的记录" });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setText(String(reader.result || ""));
      setFileName(f.name);
      setResult(null);
    };
    reader.readAsText(f, "utf-8");
  };

  const submit = async () => {
    if (text.trim().length < 50 || loading) return;
    setLoading(true);
    setResult(null);
    setSaveMsg("");
    try {
      const res = await fetch(`${API_BASE}/api/tools/distill`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${getToken()}`,
        },
        body: JSON.stringify({ text, target, impression }),
      });
      setResult((await res.json()) as DistillResult);
    } catch {
      setResult({ error: "后端没连上，先启动服务器再试" });
    } finally {
      setLoading(false);
    }
  };

  /** 存入人物档案：同名自动合并新旧画像 */
  const save = async () => {
    if (!result || result.error || saving) return;
    const name = (target.trim() || result.target_name || "").trim();
    if (!name) {
      setSaveMsg("在上面填一下对方的名字再存档");
      return;
    }
    setSaving(true);
    setSaveMsg("");
    try {
      const res = await fetch(`${API_BASE}/api/personas`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${getToken()}`,
        },
        body: JSON.stringify({ name, data: result }),
      });
      const d = await res.json();
      if (d.error) setSaveMsg(d.error);
      else
        setSaveMsg(
          d.merged
            ? `已合并进「${d.name}」的档案（第 ${d.distill_count} 次蒸馏，画像更完整了）`
            : `已为「${d.name}」建立档案`
        );
    } catch {
      setSaveMsg("后端没连上，存档失败");
    } finally {
      setSaving(false);
    }
  };

  if (!user) return null;

  return (
    <div className="dark relative isolate min-h-dvh text-white">
      <ClubBackground />
      <main className="relative z-10 mx-auto max-w-3xl px-4 pb-24 pt-24">
        <header className="mb-8 text-center">
          <p className="mb-2 text-xs tracking-[0.3em] text-zinc-400">PERSONA DISTILLER</p>
          <h1 className="font-serif text-3xl md:text-4xl">人物蒸馏器</h1>
          <p className="mt-3 text-sm leading-relaxed text-zinc-400">
            把和他的聊天记录倒进来，蒸馏出一张「可对话的认知模型」：
            <br />
            他是谁、他怎么想、他的阴暗面、以及怎么接他的话。
          </p>
        </header>

        {/* 输入区 */}
        <section className="rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur md:p-6">
          <div className="mb-2 flex items-center justify-between">
            <label className="text-sm text-zinc-300">聊天记录</label>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="btn-club-ghost rounded-full px-3 py-1 text-xs"
            >
              上传文件 {ACCEPT.replaceAll(".", " ").toUpperCase()}
            </button>
            <input
              ref={fileRef}
              type="file"
              accept={ACCEPT}
              className="hidden"
              onChange={(e) => handleFile(e.target.files?.[0])}
            />
          </div>
          <div className="mb-3">
            <input
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              placeholder="对方在记录里的名字（如：他 / 王总）——填了就只蒸馏他一个人，不填则自动识别"
              className="w-full rounded-xl border border-white/10 bg-black/30 px-4 py-2.5 text-sm outline-none placeholder:text-zinc-600 focus:border-white/30"
            />
          </div>
          <div className="mb-3">
            <textarea
              value={impression}
              onChange={(e) => setImpression(e.target.value)}
              rows={2}
              placeholder="你对他的主观感受（选填，帮助蒸得更准）——比如：感觉他人不错，就是忽冷忽热，我摸不透"
              className="w-full rounded-xl border border-white/10 bg-black/30 px-4 py-2.5 text-sm outline-none placeholder:text-zinc-600 focus:border-white/30"
            />
          </div>
          {fileName && (
            <p className="mb-2 text-xs text-emerald-300">已读取文件：{fileName}</p>
          )}
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={10}
            placeholder={"直接粘贴也行，比如：\n他：我这个人最看重真诚\n我：嗯嗯\n他：你别老嗯嗯，多说点你自己的想法\n……"}
            className="w-full rounded-xl border border-white/10 bg-black/30 p-3 text-sm leading-relaxed outline-none placeholder:text-zinc-600 focus:border-white/30"
          />
          <div className="mt-1 flex items-center justify-between text-xs text-zinc-500">
            <span>至少几十句效果才好，越长画像越准</span>
            <span>{text.length} 字</span>
          </div>
          <button
            type="button"
            onClick={submit}
            disabled={loading || text.trim().length < 50}
            className="btn-club-primary mt-4 w-full rounded-full py-3 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? "正在蒸馏（需要十几秒）……" : "开始蒸馏"}
          </button>
        </section>

        {/* 错误提示 */}
        {result?.error && (
          <p className="mt-6 rounded-xl border border-rose-300/20 bg-rose-400/10 p-4 text-center text-sm text-rose-200">
            {result.error}
          </p>
        )}

        {/* 结果区 */}
        {result && !result.error && (
          <div className="mt-10">
            {/* 存入档案 */}
            <div className="mb-8 rounded-2xl border border-white/15 bg-white/[0.07] p-5 backdrop-blur">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-zinc-300">
                  想把这个人留下来吗？存档后可以用新的聊天记录不断补充他的画像。
                </p>
                <button
                  type="button"
                  onClick={save}
                  disabled={saving}
                  className="btn-club-primary shrink-0 rounded-full px-6 py-2 text-sm font-semibold disabled:opacity-50"
                >
                  {saving ? "正在存档……" : "存入档案"}
                </button>
              </div>
              {saveMsg && <p className="mt-2 text-xs text-emerald-300">{saveMsg}</p>}
            </div>
            <PersonaProfile result={result} />
          </div>
        )}
      </main>
    </div>
  );
}
