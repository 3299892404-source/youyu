"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ClubBackground } from "@/components/ClubBackground";
import { getToken, getUser, type AuthUser } from "@/lib/auth";

const API_BASE = "http://127.0.0.1:8000";

const DEPTHS = ["极速", "标准", "深度"];
const TONES = ["自然手打感", "温和坚定", "锋利克制", "轻盈有张力"];

interface Alt {
  label: string;
  text: string;
}
interface Hypothesis {
  prob: string;
  text: string;
  note?: string;
}
interface Position {
  goal?: string;
  strategy?: string;
  stop_line?: string;
}
interface DecisionNode {
  if: string;
  then: string;
}
interface RespondResult {
  best?: string;
  alts?: Alt[];
  known?: string[];
  unknown?: string[];
  hypotheses?: Hypothesis[];
  position?: Position;
  decision_tree?: DecisionNode[];
  error?: string;
}

/** 复制按钮：点一下复制文本，短暂显示"已复制" */
function CopyBtn({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        } catch {
          /* 剪贴板不可用时静默 */
        }
      }}
      className="btn-club-ghost shrink-0 rounded-full px-3 py-1 text-xs"
    >
      {copied ? "已复制 ✓" : "复制"}
    </button>
  );
}

/** 选项 chips 组 */
function Chips({
  options,
  value,
  onChange,
}: {
  options: string[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((opt) => (
        <button
          key={opt}
          type="button"
          onClick={() => onChange(opt)}
          className={`rounded-full px-4 py-1.5 text-sm transition ${
            value === opt
              ? "btn-club-primary"
              : "btn-club-ghost"
          }`}
        >
          {opt}
        </button>
      ))}
    </div>
  );
}

export default function RespondPage() {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [question, setQuestion] = useState("");
  const [background, setBackground] = useState("");
  const [goal, setGoal] = useState("");
  const [depth, setDepth] = useState("标准");
  const [tone, setTone] = useState("自然手打感");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<RespondResult | null>(null);
  const [showReasoning, setShowReasoning] = useState(false);

  useEffect(() => {
    const u = getUser();
    if (!u) {
      router.replace("/welcome");
      return;
    }
    setUser(u);
  }, [router]);

  const submit = async () => {
    if (!question.trim() || loading) return;
    setLoading(true);
    setResult(null);
    setShowReasoning(false);
    try {
      const res = await fetch(`${API_BASE}/api/tools/respond`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${getToken()}`,
        },
        body: JSON.stringify({ question, background, goal, depth, tone }),
      });
      setResult((await res.json()) as RespondResult);
    } catch {
      setResult({ error: "后端没连上，先启动服务器再试" });
    } finally {
      setLoading(false);
    }
  };

  if (!user) return null;

  return (
    <div className="dark relative isolate min-h-dvh text-white">
      <ClubBackground />
      <main className="relative z-10 mx-auto max-w-3xl px-4 pb-24 pt-24">
        <header className="mb-8 text-center">
          <p className="mb-2 text-xs tracking-[0.3em] text-zinc-400">RESPOND DESK</p>
          <h1 className="font-serif text-3xl md:text-4xl">回应台</h1>
          <p className="mt-3 text-sm leading-relaxed text-zinc-400">
            把对方说的话贴上来，给你一句可以直接发送的回复。
            <br />
            不哄骗、不脑补、不用套路制造焦虑。
          </p>
        </header>

        {/* 输入表单 */}
        <section className="rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur md:p-6">
          <label className="mb-2 block text-sm text-zinc-300">
            对方说了什么 <span className="text-rose-300">*</span>
          </label>
          <textarea
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            rows={4}
            placeholder="把对方说的话原样贴上来，或者描述你卡住的那个瞬间……"
            className="w-full rounded-xl border border-white/10 bg-black/30 p-3 text-sm leading-relaxed outline-none placeholder:text-zinc-600 focus:border-white/30"
          />

          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <div>
              <label className="mb-2 block text-sm text-zinc-400">关系与背景（选填）</label>
              <textarea
                value={background}
                onChange={(e) => setBackground(e.target.value)}
                rows={2}
                placeholder="比如：认识一个月，直播间认识……"
                className="w-full rounded-xl border border-white/10 bg-black/30 p-3 text-sm outline-none placeholder:text-zinc-600 focus:border-white/30"
              />
            </div>
            <div>
              <label className="mb-2 block text-sm text-zinc-400">我想达到的结果（选填）</label>
              <textarea
                value={goal}
                onChange={(e) => setGoal(e.target.value)}
                rows={2}
                placeholder="比如：想让他主动一点，但不想显得我倒贴……"
                className="w-full rounded-xl border border-white/10 bg-black/30 p-3 text-sm outline-none placeholder:text-zinc-600 focus:border-white/30"
              />
            </div>
          </div>

          <div className="mt-4">
            <label className="mb-2 block text-sm text-zinc-400">分析深度</label>
            <Chips options={DEPTHS} value={depth} onChange={setDepth} />
          </div>
          <div className="mt-4">
            <label className="mb-2 block text-sm text-zinc-400">表达语气</label>
            <Chips options={TONES} value={tone} onChange={setTone} />
          </div>

          <button
            type="button"
            onClick={submit}
            disabled={loading || !question.trim()}
            className="btn-club-primary mt-6 w-full rounded-full py-3 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? "正在帮你想……" : "生成回应"}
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
          <section className="mt-8 space-y-6">
            {/* 最推荐 */}
            {result.best && (
              <div className="club-tape rounded-2xl border border-white/15 bg-white/10 p-6 backdrop-blur">
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-xs tracking-[0.25em] text-zinc-400">最推荐 · 直接发送</span>
                  <CopyBtn text={result.best} />
                </div>
                <p className="font-serif text-lg leading-relaxed md:text-xl">{result.best}</p>
              </div>
            )}

            {/* 备选 */}
            {!!result.alts?.length && (
              <div className="grid gap-4 md:grid-cols-2">
                {result.alts.map((alt, i) => (
                  <div
                    key={i}
                    className="rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur"
                  >
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-xs text-zinc-400">{alt.label}</span>
                      <CopyBtn text={alt.text} />
                    </div>
                    <p className="text-sm leading-relaxed text-zinc-200">{alt.text}</p>
                  </div>
                ))}
              </div>
            )}

            {/* 判断依据（可折叠） */}
            <div className="rounded-2xl border border-white/10 bg-white/5 backdrop-blur">
              <button
                type="button"
                onClick={() => setShowReasoning((v) => !v)}
                className="flex w-full items-center justify-between p-5 text-left"
              >
                <span className="font-serif text-base">判断依据</span>
                <span className="text-xs text-zinc-400">{showReasoning ? "收起 ▲" : "展开 ▼"}</span>
              </button>

              {showReasoning && (
                <div className="space-y-6 border-t border-white/10 p-5">
                  {/* 已知 / 未知 */}
                  <div className="grid gap-4 md:grid-cols-2">
                    <div>
                      <h3 className="mb-2 text-sm text-emerald-300">已知事实</h3>
                      <ul className="space-y-1.5 text-sm text-zinc-300">
                        {result.known?.map((k, i) => (
                          <li key={i} className="flex gap-2">
                            <span className="text-emerald-300">·</span>
                            {k}
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <h3 className="mb-2 text-sm text-amber-300">还不知道的事</h3>
                      <ul className="space-y-1.5 text-sm text-zinc-300">
                        {result.unknown?.map((k, i) => (
                          <li key={i} className="flex gap-2">
                            <span className="text-amber-300">·</span>
                            {k}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  {/* 竞争假设 */}
                  {!!result.hypotheses?.length && (
                    <div>
                      <h3 className="mb-2 text-sm text-zinc-300">几种可能的真相</h3>
                      <div className="space-y-3">
                        {result.hypotheses.map((h, i) => (
                          <div key={i} className="rounded-xl bg-black/30 p-4">
                            <div className="mb-1 flex items-center gap-3">
                              <span className="rounded-full border border-white/20 px-2 py-0.5 text-xs text-zinc-300">
                                {h.prob}
                              </span>
                              <p className="text-sm text-zinc-200">{h.text}</p>
                            </div>
                            {h.note && <p className="mt-1 pl-1 text-xs text-zinc-500">{h.note}</p>}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* 仓位建议 */}
                  {result.position && (
                    <div>
                      <h3 className="mb-2 text-sm text-zinc-300">本轮策略</h3>
                      <dl className="space-y-2 rounded-xl bg-black/30 p-4 text-sm">
                        {result.position.goal && (
                          <div className="flex gap-3">
                            <dt className="w-16 shrink-0 text-zinc-500">本轮目标</dt>
                            <dd className="text-zinc-200">{result.position.goal}</dd>
                          </div>
                        )}
                        {result.position.strategy && (
                          <div className="flex gap-3">
                            <dt className="w-16 shrink-0 text-zinc-500">投入策略</dt>
                            <dd className="text-zinc-200">{result.position.strategy}</dd>
                          </div>
                        )}
                        {result.position.stop_line && (
                          <div className="flex gap-3">
                            <dt className="w-16 shrink-0 text-rose-300/80">止损线</dt>
                            <dd className="text-zinc-200">{result.position.stop_line}</dd>
                          </div>
                        )}
                      </dl>
                    </div>
                  )}

                  {/* 决策树 */}
                  {!!result.decision_tree?.length && (
                    <div>
                      <h3 className="mb-2 text-sm text-zinc-300">下一步怎么走</h3>
                      <div className="space-y-2">
                        {result.decision_tree.map((d, i) => (
                          <div
                            key={i}
                            className="flex flex-col gap-1 rounded-xl bg-black/30 p-4 text-sm md:flex-row md:items-start md:gap-3"
                          >
                            <span className="shrink-0 text-zinc-400">如果 {d.if}</span>
                            <span className="hidden text-zinc-600 md:inline">→</span>
                            <span className="text-zinc-200">{d.then}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
