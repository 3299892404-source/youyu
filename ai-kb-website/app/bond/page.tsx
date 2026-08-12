"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ClubBackground } from "@/components/ClubBackground";
import { getToken, getUser, type AuthUser } from "@/lib/auth";

const API_BASE = "http://127.0.0.1:8000";

const RELATION_TYPES = [
  { key: "mentor", label: "拜师", hint: "拜 TA 为师，跟着学" },
  { key: "lover", label: "恋人", hint: "绑定恋爱关系" },
  { key: "bestie", label: "闺蜜", hint: "绑定闺蜜关系" },
  { key: "friend", label: "好友", hint: "绑定好友关系" },
];

interface OtherUser {
  id: string;
  username: string;
  role: string;
  role_label: string;
}
interface Relation {
  id: string;
  type: string;
  type_label: string;
  status: string;
  direction: "in" | "out";
  other: OtherUser | null;
}
interface Relations {
  incoming: Relation[];
  outgoing: Relation[];
  bonds: Relation[];
}

export default function BondPage() {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [relations, setRelations] = useState<Relations | null>(null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<OtherUser[]>([]);
  const [searching, setSearching] = useState(false);
  const [toast, setToast] = useState("");

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 2500);
  };

  const authed = useCallback(
    async (path: string, method = "GET", body?: object) => {
      const res = await fetch(`${API_BASE}${path}`, {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${getToken()}`,
        },
        body: body ? JSON.stringify(body) : undefined,
      });
      return res.json();
    },
    []
  );

  const refresh = useCallback(async () => {
    const d = await authed("/api/relations/me");
    if (!d.error) setRelations(d as Relations);
  }, [authed]);

  useEffect(() => {
    const u = getUser();
    if (!u) {
      router.replace("/welcome");
      return;
    }
    setUser(u);
    refresh();
  }, [router, refresh]);

  const search = async () => {
    if (!query.trim() || searching) return;
    setSearching(true);
    try {
      const d = await authed(`/api/users/search?q=${encodeURIComponent(query.trim())}`);
      setResults(Array.isArray(d) ? d : []);
    } finally {
      setSearching(false);
    }
  };

  const sendRequest = async (to: OtherUser, type: string) => {
    const d = await authed("/api/relations", "POST", { to_username: to.username, type });
    if (d.error) notify(d.error);
    else {
      notify(`已向 ${to.username} 发出「${d.relation.type_label}」申请`);
      setResults([]);
      setQuery("");
      refresh();
    }
  };

  const act = async (rid: string, action: "accept" | "decline" | "remove") => {
    const d = await authed(`/api/relations/${rid}/${action}`, "POST");
    if (d.error) notify(d.error);
    else {
      notify(action === "accept" ? "关系结成啦，双方各 +10 经验" : "已处理");
      refresh();
    }
  };

  if (!user) return null;

  return (
    <div className="dark relative isolate min-h-dvh text-white">
      <ClubBackground />
      <main className="relative z-10 mx-auto max-w-3xl px-4 pb-24 pt-24">
        <header className="mb-8 text-center">
          <p className="mb-2 text-xs tracking-[0.3em] text-zinc-400">BONDS</p>
          <h1 className="font-serif text-3xl md:text-4xl">我的关系</h1>
          <p className="mt-3 text-sm text-zinc-400">
            拜师、绑关系——在忧愈找到同行的人。结成关系双方各 +10 经验。
          </p>
        </header>

        {/* 轻提示 */}
        {toast && (
          <p className="fixed left-1/2 top-20 z-50 -translate-x-1/2 rounded-full border border-white/20 bg-black/80 px-5 py-2 text-sm text-white backdrop-blur">
            {toast}
          </p>
        )}

        {/* 收到的申请 */}
        {!!relations?.incoming.length && (
          <section className="mb-8 rounded-2xl border border-rose-300/25 bg-rose-400/10 p-5 backdrop-blur">
            <h2 className="mb-3 font-serif text-base">发给我的申请（{relations.incoming.length}）</h2>
            <div className="space-y-3">
              {relations.incoming.map((r) => (
                <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-black/30 p-4">
                  <p className="text-sm">
                    <span className="font-medium">{r.other?.username}</span>
                    <span className="ml-2 rounded-full border border-white/20 px-2 py-0.5 text-xs text-zinc-400">
                      {r.other?.role_label}
                    </span>
                    <span className="ml-2 text-zinc-400">想和你「{r.type_label}」</span>
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => act(r.id, "accept")}
                      className="btn-club-primary rounded-full px-4 py-1.5 text-xs font-semibold"
                    >
                      接受
                    </button>
                    <button
                      type="button"
                      onClick={() => act(r.id, "decline")}
                      className="btn-club-ghost rounded-full px-4 py-1.5 text-xs"
                    >
                      婉拒
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 已结成的关系 */}
        <section className="mb-8 rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur md:p-6">
          <h2 className="mb-3 font-serif text-base">已结成的关系</h2>
          {relations?.bonds.length ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {relations.bonds.map((r) => (
                <div key={r.id} className="rounded-xl border border-white/10 bg-black/30 p-4">
                  <div className="flex items-center justify-between">
                    <span className="rounded-full border border-white/25 bg-white/10 px-2.5 py-0.5 text-xs">
                      {r.type_label}
                    </span>
                    <button
                      type="button"
                      onClick={() => act(r.id, "remove")}
                      className="text-xs text-zinc-500 transition hover:text-rose-300"
                    >
                      解除
                    </button>
                  </div>
                  <p className="mt-2 font-medium">{r.other?.username}</p>
                  <p className="text-xs text-zinc-500">{r.other?.role_label}</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-zinc-500">还没有结成的关系，去下面找个人绑定吧。</p>
          )}
        </section>

        {/* 我发出的申请 */}
        {!!relations?.outgoing.length && (
          <section className="mb-8 rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur md:p-6">
            <h2 className="mb-3 font-serif text-base">我发出的申请（等待对方处理）</h2>
            <div className="space-y-2">
              {relations.outgoing.map((r) => (
                <div key={r.id} className="flex items-center justify-between rounded-xl bg-black/30 p-3 text-sm">
                  <span>
                    「{r.type_label}」→ {r.other?.username}
                  </span>
                  <button
                    type="button"
                    onClick={() => act(r.id, "remove")}
                    className="text-xs text-zinc-500 transition hover:text-rose-300"
                  >
                    撤回
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 找人 */}
        <section className="rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur md:p-6">
          <h2 className="mb-1 font-serif text-base">找人绑关系</h2>
          <p className="mb-4 text-xs text-zinc-500">输入对方的用户名搜索，选择关系类型发出申请，对方同意后生效。</p>
          <div className="flex gap-2">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && search()}
              placeholder="输入用户名……"
              className="flex-1 rounded-full border border-white/10 bg-black/30 px-4 py-2.5 text-sm outline-none placeholder:text-zinc-600 focus:border-white/30"
            />
            <button
              type="button"
              onClick={search}
              disabled={searching || !query.trim()}
              className="btn-club-primary rounded-full px-6 py-2.5 text-sm font-semibold disabled:opacity-50"
            >
              {searching ? "搜索中" : "搜索"}
            </button>
          </div>

          {!!results.length && (
            <div className="mt-4 space-y-3">
              {results.map((u) => (
                <div key={u.id} className="rounded-xl border border-white/10 bg-black/30 p-4">
                  <p className="text-sm">
                    <span className="font-medium">{u.username}</span>
                    <span className="ml-2 rounded-full border border-white/20 px-2 py-0.5 text-xs text-zinc-400">
                      {u.role_label}
                    </span>
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {RELATION_TYPES.map((t) => (
                      <button
                        key={t.key}
                        type="button"
                        title={t.hint}
                        onClick={() => sendRequest(u, t.key)}
                        className="btn-club-ghost rounded-full px-4 py-1.5 text-xs"
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
          {results.length === 0 && query && !searching && (
            <p className="mt-4 text-center text-xs text-zinc-600">没找到就叫 TA 先来忧愈注册一个账号吧</p>
          )}
        </section>
      </main>
    </div>
  );
}
