"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ClubBackground } from "@/components/ClubBackground";
import { ROLES, setAuth, getUser, type AuthUser } from "@/lib/auth";

const API_BASE = "http://127.0.0.1:8000";

type Role = AuthUser["role"];

export default function WelcomePage() {
  const router = useRouter();
  const [role, setRole] = useState<Role | null>(null);
  const [mode, setMode] = useState<"register" | "login">("register");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  // 已登录直接进入答疑
  useEffect(() => {
    if (getUser()) router.replace("/chat");
  }, [router]);

  const submit = async () => {
    setError("");
    if (!role) return setError("先选一个身份哦");
    if (username.trim().length < 2) return setError("用户名至少 2 个字");
    if (password.length < 4) return setError("密码至少 4 位");
    setBusy(true);
    try {
      const res = await fetch(`${API_BASE}/api/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: username.trim(), password, role }),
      });
      const data = await res.json();
      if (data.error) {
        setError(data.error);
      } else {
        setAuth(data.token, data.user);
        router.push("/chat");
      }
    } catch {
      setError("连不上后端……请双击「启动忧愈.bat」拉起服务再试");
    } finally {
      setBusy(false);
    }
  };

  const picked = ROLES.find((r) => r.key === role);

  return (
    <div className="dark relative isolate min-h-dvh text-white">
      <ClubBackground />
      <section className="relative mx-auto flex min-h-[calc(100dvh-3.5rem)] max-w-3xl flex-col justify-center px-4 py-10">
        <div className="text-center">
          <p className="text-[10px] tracking-[0.4em] text-white/35">WELCOME TO YOUYU</p>
          <h1 className="mt-2 font-serif text-2xl font-bold tracking-tight sm:text-3xl">
            欢迎来到忧愈大家庭
          </h1>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-white/55">
            这里有AI为你的专属知识答疑解惑。选一个最像你的身份，
            我们只给你看对你有用的知识。
          </p>
        </div>

        {/* 第一步：身份三选一 */}
        <div className="mt-8 grid gap-3 sm:grid-cols-3">
          {ROLES.map((r) => (
            <button
              key={r.key}
              type="button"
              onClick={() => setRole(r.key)}
              className={`group rounded-2xl border p-5 text-left backdrop-blur-sm transition-all ${
                role === r.key
                  ? "border-white/60 bg-white/[0.14] shadow-[0_8px_30px_rgba(255,255,255,0.12)]"
                  : "border-white/12 bg-white/[0.05] hover:border-white/30 hover:bg-white/[0.09]"
              }`}
            >
              <div className="text-3xl">{r.icon}</div>
              <div className="mt-2 font-serif text-lg font-bold">{r.label}</div>
              <p className="mt-1.5 text-xs leading-relaxed text-white/50">{r.desc}</p>
              {role === r.key && (
                <p className="mt-2 text-xs font-medium text-pink-200/90">✓ 已选择</p>
              )}
            </button>
          ))}
        </div>

        {/* 第二步：注册 / 登录 */}
        <div
          className={`mx-auto mt-6 w-full max-w-md rounded-2xl border border-white/12 bg-white/[0.05] p-6 backdrop-blur-sm transition-opacity ${
            role ? "opacity-100" : "pointer-events-none opacity-40"
          }`}
        >
          <div className="flex rounded-full border border-white/15 p-1 text-sm">
            {(["register", "login"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setMode(m);
                  setError("");
                }}
                className={`flex-1 rounded-full py-1.5 transition-colors ${
                  mode === m ? "bg-white/15 font-semibold" : "text-white/50 hover:text-white/80"
                }`}
              >
                {m === "register" ? "我是新面孔" : "我来过"}
              </button>
            ))}
          </div>

          <div className="mt-4 space-y-3">
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="给自己起个名字（2-20 字）"
              maxLength={20}
              className="w-full rounded-xl border border-white/20 bg-white/[0.06] px-3.5 py-2.5 text-sm placeholder-white/35 outline-none focus-visible:border-white/45"
            />
            <input
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && submit()}
              type="password"
              placeholder="密码（至少 4 位）"
              className="w-full rounded-xl border border-white/20 bg-white/[0.06] px-3.5 py-2.5 text-sm placeholder-white/35 outline-none focus-visible:border-white/45"
            />
          </div>

          {error && <p className="mt-3 text-xs text-rose-300/90">⚠️ {error}</p>}

          <button
            type="button"
            onClick={submit}
            disabled={busy || !role}
            className="btn-club-primary mt-4 w-full rounded-full py-2.5 text-sm font-semibold disabled:opacity-40"
          >
            {busy
              ? "请稍等…"
              : mode === "register"
                ? `以「${picked?.label ?? ""}」身份加入大家庭 →`
                : "回到大家庭 →"}
          </button>
          <p className="mt-3 text-center text-[11px] leading-relaxed text-white/35">
            身份决定你能看到的知识范围，注册后在操作端由管理员调整。
          </p>
        </div>
      </section>
    </div>
  );
}
