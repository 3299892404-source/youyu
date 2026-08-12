"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ClubBackground } from "@/components/ClubBackground";
import { PersonaProfile, type DistillResult } from "@/components/PersonaProfile";
import { getToken, getUser, type AuthUser } from "@/lib/auth";

const API_BASE = "http://127.0.0.1:8000";

interface PersonaCard {
  id: string;
  name: string;
  label: string;
  summary: string;
  trust_score: number;
  intimacy_score: number;
  distill_count: number;
  updated_at: number;
  top_danger: string | null;
}

interface Advice {
  overview?: string;
  watch_out?: { name: string; reason: string }[];
  cherish?: { name: string; reason: string }[];
  action?: string;
  error?: string;
}

const DANGER_BADGE: Record<string, string> = {
  低: "border-zinc-400/40 text-zinc-400",
  中: "border-amber-300/50 text-amber-300",
  高: "border-rose-400/60 text-rose-300",
};

/** 迷你评分条 */
function MiniBar({ value, className }: { value: number; className: string }) {
  return (
    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
      <div
        className={`h-full rounded-full ${className}`}
        style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
      />
    </div>
  );
}

export default function PersonasPage() {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [people, setPeople] = useState<PersonaCard[]>([]);
  const [advice, setAdvice] = useState<Advice | null>(null);
  const [adviceLoading, setAdviceLoading] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [detail, setDetail] = useState<DistillResult | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const authed = useCallback(async (path: string, method = "GET", body?: object) => {
    const res = await fetch(`${API_BASE}${path}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${getToken()}`,
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    return res.json();
  }, []);

  const loadAdvice = useCallback(async () => {
    setAdviceLoading(true);
    try {
      setAdvice(await authed("/api/personas/advice"));
    } catch {
      setAdvice({ error: "后端没连上" });
    } finally {
      setAdviceLoading(false);
    }
  }, [authed]);

  useEffect(() => {
    const u = getUser();
    if (!u) {
      router.replace("/welcome");
      return;
    }
    setUser(u);
    authed("/api/personas").then((d) => {
      if (Array.isArray(d)) setPeople(d);
    });
  }, [router, authed]);

  /** 展开/收起某人的完整档案 */
  const toggle = async (p: PersonaCard) => {
    if (openId === p.id) {
      setOpenId(null);
      setDetail(null);
      return;
    }
    setOpenId(p.id);
    setDetail(null);
    setDetailLoading(true);
    try {
      const d = await authed(`/api/personas/${p.id}`);
      if (!d.error) setDetail({ ...d.profile, target_name: p.name });
    } finally {
      setDetailLoading(false);
    }
  };

  const remove = async (p: PersonaCard) => {
    if (!confirm(`确定删掉「${p.name}」的档案吗？蒸馏记录会一起删除。`)) return;
    await authed(`/api/personas/${p.id}/delete`, "POST");
    setPeople((prev) => prev.filter((x) => x.id !== p.id));
    if (openId === p.id) {
      setOpenId(null);
      setDetail(null);
    }
  };

  if (!user) return null;

  const byTrust = [...people].sort((a, b) => b.trust_score - a.trust_score).slice(0, 5);
  const byIntimacy = [...people].sort((a, b) => b.intimacy_score - a.intimacy_score).slice(0, 5);

  return (
    <div className="dark relative isolate min-h-dvh text-white">
      <ClubBackground />
      <main className="relative z-10 mx-auto max-w-3xl px-4 pb-24 pt-24">
        <header className="mb-8 text-center">
          <p className="mb-2 text-xs tracking-[0.3em] text-zinc-400">INNER CIRCLE</p>
          <h1 className="font-serif text-3xl md:text-4xl">身边人</h1>
          <p className="mt-3 text-sm text-zinc-400">
            你蒸馏过的每个人都在这里有份档案，越蒸越完整。
          </p>
        </header>

        {people.length === 0 && (
          <div className="rounded-2xl border border-white/10 bg-white/5 p-10 text-center backdrop-blur">
            <p className="text-sm text-zinc-400">还没有人物档案。</p>
            <button
              type="button"
              onClick={() => router.push("/distill")}
              className="btn-club-primary mt-4 rounded-full px-6 py-2 text-sm font-semibold"
            >
              去蒸馏第一个人 →
            </button>
          </div>
        )}

        {people.length > 0 && (
          <>
            {/* 好兄弟建议 */}
            <section className="club-tape mb-8 rounded-2xl border border-white/15 bg-white/[0.07] p-6 backdrop-blur">
              <div className="mb-3 flex items-center justify-between">
                <p className="text-xs tracking-[0.25em] text-zinc-400">好兄弟说</p>
                <button
                  type="button"
                  onClick={loadAdvice}
                  disabled={adviceLoading}
                  className="btn-club-ghost rounded-full px-4 py-1 text-xs disabled:opacity-50"
                >
                  {adviceLoading ? "他在想……" : advice ? "再聊聊" : "听听兄弟的建议"}
                </button>
              </div>
              {advice && !advice.error && (
                <div className="space-y-3 text-sm leading-relaxed">
                  {advice.overview && <p className="text-zinc-200">{advice.overview}</p>}
                  {!!advice.watch_out?.length && (
                    <div>
                      <p className="mb-1 text-xs text-rose-300">留个心眼</p>
                      {advice.watch_out.map((w, i) => (
                        <p key={i} className="mt-1 text-zinc-300">
                          <span className="font-medium text-rose-100">{w.name}：</span>
                          {w.reason}
                        </p>
                      ))}
                    </div>
                  )}
                  {!!advice.cherish?.length && (
                    <div>
                      <p className="mb-1 text-xs text-emerald-300">值得深交</p>
                      {advice.cherish.map((w, i) => (
                        <p key={i} className="mt-1 text-zinc-300">
                          <span className="font-medium text-emerald-100">{w.name}：</span>
                          {w.reason}
                        </p>
                      ))}
                    </div>
                  )}
                  {advice.action && (
                    <p className="rounded-xl bg-black/30 p-3 text-zinc-200">
                      <span className="mr-2 text-amber-300">最近该做</span>
                      {advice.action}
                    </p>
                  )}
                </div>
              )}
              {advice?.error && <p className="text-sm text-rose-200">{advice.error}</p>}
              {!advice && !adviceLoading && (
                <p className="text-sm text-zinc-500">点一下，让兄弟看完你的关系网给你掏心窝子。</p>
              )}
            </section>

            {/* 排行榜 */}
            <section className="mb-8 grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur">
                <p className="mb-3 text-xs tracking-[0.25em] text-zinc-400">可信任度榜</p>
                <div className="space-y-2.5">
                  {byTrust.map((p, i) => (
                    <div key={p.id} className="flex items-center gap-2 text-sm">
                      <span className="w-4 text-zinc-500">{i + 1}</span>
                      <span className="w-20 truncate">{p.name}</span>
                      <MiniBar value={p.trust_score} className="bg-gradient-to-r from-sky-300 to-emerald-300" />
                      <span className="w-8 text-right text-xs text-zinc-400">{p.trust_score}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur">
                <p className="mb-3 text-xs tracking-[0.25em] text-zinc-400">可亲密度榜</p>
                <div className="space-y-2.5">
                  {byIntimacy.map((p, i) => (
                    <div key={p.id} className="flex items-center gap-2 text-sm">
                      <span className="w-4 text-zinc-500">{i + 1}</span>
                      <span className="w-20 truncate">{p.name}</span>
                      <MiniBar value={p.intimacy_score} className="bg-gradient-to-r from-fuchsia-300 to-rose-300" />
                      <span className="w-8 text-right text-xs text-zinc-400">{p.intimacy_score}</span>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* 人物卡片 */}
            <section className="space-y-4">
              {people.map((p) => (
                <div
                  key={p.id}
                  className="rounded-2xl border border-white/10 bg-white/5 backdrop-blur transition hover:border-white/25"
                >
                  <button
                    type="button"
                    onClick={() => toggle(p)}
                    className="w-full p-5 text-left"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-serif text-lg">{p.name}</h2>
                      {p.label && (
                        <span className="rounded-full border border-white/20 bg-black/30 px-2.5 py-0.5 text-xs text-zinc-300">
                          {p.label}
                        </span>
                      )}
                      {p.top_danger && (
                        <span className={`rounded-full border px-2 py-0.5 text-[10px] ${DANGER_BADGE[p.top_danger] ?? DANGER_BADGE["低"]}`}>
                          风险 {p.top_danger}
                        </span>
                      )}
                      <span className="ml-auto text-xs text-zinc-500">
                        第 {p.distill_count} 次蒸馏
                      </span>
                    </div>
                    <div className="mt-3 flex items-center gap-4 text-xs text-zinc-400">
                      <span className="flex flex-1 items-center gap-2">
                        信任
                        <MiniBar value={p.trust_score} className="bg-gradient-to-r from-sky-300 to-emerald-300" />
                        {p.trust_score}
                      </span>
                      <span className="flex flex-1 items-center gap-2">
                        亲密
                        <MiniBar value={p.intimacy_score} className="bg-gradient-to-r from-fuchsia-300 to-rose-300" />
                        {p.intimacy_score}
                      </span>
                    </div>
                    {p.summary && (
                      <p className="mt-2 line-clamp-2 text-sm text-zinc-500">{p.summary}</p>
                    )}
                    <p className="mt-2 text-xs text-zinc-600">
                      {openId === p.id ? "收起 ▲" : "查看完整档案 ▼"}
                    </p>
                  </button>

                  {openId === p.id && (
                    <div className="border-t border-white/10 p-5">
                      <div className="mb-4 flex justify-end">
                        <button
                          type="button"
                          onClick={() => remove(p)}
                          className="text-xs text-zinc-500 transition hover:text-rose-300"
                        >
                          删除档案
                        </button>
                      </div>
                      {detailLoading && <p className="text-sm text-zinc-500">加载中……</p>}
                      {detail && <PersonaProfile result={detail} />}
                    </div>
                  )}
                </div>
              ))}
            </section>
          </>
        )}
      </main>
    </div>
  );
}
