"use client";

/** 人物画像的完整渲染（蒸馏器结果页 & 身边人档案详情共用） */

export interface Profile {
  label?: string;
  age_range?: string;
  vibe?: string;
  traits?: string[];
  summary?: string;
}
export interface TopWord {
  word: string;
  count: number;
}
export interface Dialectic {
  word: string;
  synonyms?: string[];
  opposite?: string;
  question?: string;
}
export interface Strategy {
  topic: string;
  answer?: string;
  challenge?: string;
  ask?: string;
}
export interface DarkSide {
  trait: string;
  evidence?: string;
  danger?: string; // 低/中/高
}
export interface Handling {
  scenario: string;
  strategy?: string;
  boundary?: string;
}
export interface DeepReading {
  attachment?: string;
  fear?: string;
  desire?: string;
  origin?: string;
}
export interface DistillResult {
  target_name?: string;
  reply_to_user?: string;
  profile?: Profile;
  top_words?: TopWord[];
  how_he_thinks?: string[];
  what_he_cares?: string[];
  deep_reading?: DeepReading;
  trust_score?: number;
  trust_reason?: string;
  intimacy_score?: number;
  intimacy_reason?: string;
  dark_side?: DarkSide[];
  handling?: Handling[];
  dialectics?: Dialectic[];
  strategies?: Strategy[];
  goal?: { growth?: string; spark?: string };
  error?: string;
}

/** 危险程度徽章配色 */
const DANGER_STYLE: Record<string, string> = {
  低: "border-zinc-400/40 text-zinc-300",
  中: "border-amber-300/50 text-amber-300",
  高: "border-rose-400/60 text-rose-300",
};

/** 评分条：可信任度 / 可亲密度 */
function ScoreBar({
  label,
  value,
  reason,
  barClass,
}: {
  label: string;
  value: number;
  reason?: string;
  barClass: string;
}) {
  return (
    <div className="rounded-xl bg-black/30 p-4">
      <div className="flex items-baseline justify-between">
        <span className="text-xs text-zinc-400">{label}</span>
        <span className="font-serif text-xl font-bold">{value}</span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
        <div
          className={`h-full rounded-full ${barClass}`}
          style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
        />
      </div>
      {reason && <p className="mt-2 text-xs leading-relaxed text-zinc-500">{reason}</p>}
    </div>
  );
}

export function PersonaProfile({ result }: { result: DistillResult }) {
  const maxCount = Math.max(1, ...(result.top_words ?? []).map((w) => w.count));

  return (
    <section className="space-y-8">
      {/* 蒸馏后对使用者说的话 */}
      {result.reply_to_user && (
        <div className="rounded-2xl border border-emerald-300/25 bg-emerald-950/20 p-5 backdrop-blur">
          <p className="mb-2 text-xs tracking-[0.25em] text-emerald-300/80">蒸完了，跟你说两句</p>
          <p className="text-sm leading-relaxed text-zinc-100">{result.reply_to_user}</p>
        </div>
      )}

      {/* STAGE01 人物画像 */}
      {result.profile && (
        <div className="club-tape rounded-2xl border border-white/15 bg-white/10 p-6 backdrop-blur">
          <p className="mb-3 text-xs tracking-[0.25em] text-zinc-400">
            STAGE 01 · 人物画像
            {result.target_name && (
              <span className="ml-2 rounded-full border border-white/25 px-2 py-0.5 tracking-normal text-zinc-300">
                蒸馏对象：{result.target_name}
              </span>
            )}
          </p>
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h2 className="font-serif text-2xl">{result.profile.label}</h2>
            {result.profile.age_range && (
              <span className="text-sm text-zinc-400">{result.profile.age_range}</span>
            )}
          </div>
          {result.profile.vibe && (
            <p className="mt-1 text-sm text-zinc-400">{result.profile.vibe}</p>
          )}
          {!!result.profile.traits?.length && (
            <div className="mt-3 flex flex-wrap gap-2">
              {result.profile.traits.map((t, i) => (
                <span
                  key={i}
                  className="rounded-full border border-white/20 bg-black/30 px-3 py-1 text-xs text-zinc-200"
                >
                  {t}
                </span>
              ))}
            </div>
          )}
          {result.profile.summary && (
            <p className="mt-4 text-sm leading-relaxed text-zinc-300">{result.profile.summary}</p>
          )}
          {/* 双评分 */}
          {(result.trust_score !== undefined || result.intimacy_score !== undefined) && (
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {result.trust_score !== undefined && (
                <ScoreBar
                  label="可信任度"
                  value={result.trust_score}
                  reason={result.trust_reason}
                  barClass="bg-gradient-to-r from-sky-300 to-emerald-300"
                />
              )}
              {result.intimacy_score !== undefined && (
                <ScoreBar
                  label="可亲密度"
                  value={result.intimacy_score}
                  reason={result.intimacy_reason}
                  barClass="bg-gradient-to-r from-fuchsia-300 to-rose-300"
                />
              )}
            </div>
          )}
        </div>
      )}

      {/* STAGE02 高频词 */}
      {!!result.top_words?.length && (
        <div className="rounded-2xl border border-white/10 bg-white/5 p-6 backdrop-blur">
          <p className="mb-4 text-xs tracking-[0.25em] text-zinc-400">STAGE 02 · 他的高频词</p>
          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-2">
            {result.top_words.map((w, i) => (
              <span
                key={i}
                className="text-zinc-200"
                style={{ fontSize: `${13 + (w.count / maxCount) * 14}px` }}
                title={`出现 ${w.count} 次`}
              >
                {w.word}
                <sup className="ml-0.5 text-[10px] text-zinc-500">{w.count}</sup>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* STAGE03 思维逻辑 · 价值偏好 */}
      {(!!result.how_he_thinks?.length || !!result.what_he_cares?.length) && (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur">
            <p className="mb-3 text-xs tracking-[0.25em] text-zinc-400">STAGE 03 · 他怎么想</p>
            <ul className="space-y-2 text-sm leading-relaxed text-zinc-300">
              {result.how_he_thinks?.map((t, i) => (
                <li key={i} className="flex gap-2">
                  <span className="text-zinc-500">·</span>
                  {t}
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur">
            <p className="mb-3 text-xs tracking-[0.25em] text-zinc-400">STAGE 03 · 他在意什么</p>
            <ul className="space-y-2 text-sm leading-relaxed text-zinc-300">
              {result.what_he_cares?.map((t, i) => (
                <li key={i} className="flex gap-2">
                  <span className="text-zinc-500">·</span>
                  {t}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* STAGE 03+ 深层解读 */}
      {result.deep_reading && (
        <div className="rounded-2xl border border-violet-300/20 bg-violet-950/20 p-6 backdrop-blur">
          <p className="mb-4 text-xs tracking-[0.25em] text-violet-300/70">
            STAGE 03+ · 深层解读（推测，供参考）
          </p>
          <div className="grid gap-3 text-sm leading-relaxed sm:grid-cols-2">
            {result.deep_reading.attachment && (
              <div className="rounded-xl bg-black/30 p-4">
                <p className="mb-1 text-xs text-violet-300">依恋类型</p>
                <p className="text-zinc-300">{result.deep_reading.attachment}</p>
              </div>
            )}
            {result.deep_reading.fear && (
              <div className="rounded-xl bg-black/30 p-4">
                <p className="mb-1 text-xs text-violet-300">核心恐惧</p>
                <p className="text-zinc-300">{result.deep_reading.fear}</p>
              </div>
            )}
            {result.deep_reading.desire && (
              <div className="rounded-xl bg-black/30 p-4">
                <p className="mb-1 text-xs text-violet-300">核心渴望</p>
                <p className="text-zinc-300">{result.deep_reading.desire}</p>
              </div>
            )}
            {result.deep_reading.origin && (
              <div className="rounded-xl bg-black/30 p-4">
                <p className="mb-1 text-xs text-violet-300">经历线索</p>
                <p className="text-zinc-300">{result.deep_reading.origin}</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* STAGE 03++ 阴暗面勘测 */}
      {!!result.dark_side?.length && (
        <div>
          <p className="mb-1 text-xs tracking-[0.25em] text-rose-300/70">STAGE 03++ · 阴暗面勘测</p>
          <p className="mb-3 text-xs text-zinc-500">不粉饰、不制造焦虑——看清风险，才好决定怎么相处。</p>
          <div className="space-y-4">
            {result.dark_side.map((d, i) => (
              <div
                key={i}
                className="rounded-2xl border border-rose-400/20 bg-rose-950/20 p-5 backdrop-blur"
              >
                <div className="flex flex-wrap items-center gap-3">
                  <h3 className="font-serif text-base text-rose-100">{d.trait}</h3>
                  {d.danger && (
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-xs ${DANGER_STYLE[d.danger] ?? DANGER_STYLE["低"]}`}
                    >
                      风险 {d.danger}
                    </span>
                  )}
                </div>
                {d.evidence && (
                  <p className="mt-2 text-sm leading-relaxed text-zinc-400">
                    <span className="text-zinc-600">依据：</span>
                    {d.evidence}
                  </p>
                )}
                {result.handling?.[i] && (
                  <div className="mt-3 space-y-2 rounded-xl bg-black/30 p-4 text-sm leading-relaxed">
                    <p className="text-zinc-300">
                      <span className="mr-2 text-emerald-300">相处之道</span>
                      {result.handling[i].strategy}
                    </p>
                    {result.handling[i].boundary && (
                      <p className="text-zinc-300">
                        <span className="mr-2 text-rose-300">底线</span>
                        {result.handling[i].boundary}
                      </p>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* STAGE04 近义扩展 · 反义辩证 */}
      {!!result.dialectics?.length && (
        <div>
          <p className="mb-3 text-xs tracking-[0.25em] text-zinc-400">STAGE 04 · 吃透他的高频概念</p>
          <div className="grid gap-4 md:grid-cols-2">
            {result.dialectics.map((d, i) => (
              <div key={i} className="rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur">
                <h3 className="font-serif text-lg">{d.word}</h3>
                {!!d.synonyms?.length && (
                  <p className="mt-2 text-sm text-zinc-300">
                    <span className="text-zinc-500">近义扩展：</span>
                    {d.synonyms.join("、")}
                  </p>
                )}
                {d.opposite && (
                  <p className="mt-1 text-sm text-zinc-300">
                    <span className="text-zinc-500">它的反面：</span>
                    {d.opposite}
                  </p>
                )}
                {d.question && (
                  <p className="mt-3 rounded-xl bg-black/30 p-3 text-sm leading-relaxed text-emerald-200/90">
                    问他：{d.question}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* STAGE05 应答策略库 */}
      {!!result.strategies?.length && (
        <div>
          <p className="mb-3 text-xs tracking-[0.25em] text-zinc-400">STAGE 05 · 应答策略库</p>
          <div className="space-y-4">
            {result.strategies.map((s, i) => (
              <div key={i} className="rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur">
                <h3 className="mb-3 font-serif text-base">{s.topic}</h3>
                <div className="grid gap-3 text-sm leading-relaxed md:grid-cols-3">
                  {s.answer && (
                    <div className="rounded-xl bg-black/30 p-3">
                      <p className="mb-1 text-xs text-emerald-300">如何回答</p>
                      <p className="text-zinc-300">{s.answer}</p>
                    </div>
                  )}
                  {s.challenge && (
                    <div className="rounded-xl bg-black/30 p-3">
                      <p className="mb-1 text-xs text-amber-300">适当挑战</p>
                      <p className="text-zinc-300">{s.challenge}</p>
                    </div>
                  )}
                  {s.ask && (
                    <div className="rounded-xl bg-black/30 p-3">
                      <p className="mb-1 text-xs text-sky-300">提出问题</p>
                      <p className="text-zinc-300">{s.ask}</p>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* STAGE06 目标 */}
      {result.goal && (
        <div className="rounded-2xl border border-white/15 bg-white/10 p-6 backdrop-blur">
          <p className="mb-3 text-xs tracking-[0.25em] text-zinc-400">STAGE 06 · 长期目标</p>
          <div className="space-y-3 text-sm leading-relaxed">
            {result.goal.growth && (
              <p className="text-zinc-200">
                <span className="mr-2 rounded-full border border-white/20 px-2 py-0.5 text-xs text-zinc-400">
                  成长性
                </span>
                {result.goal.growth}
              </p>
            )}
            {result.goal.spark && (
              <p className="text-zinc-200">
                <span className="mr-2 rounded-full border border-white/20 px-2 py-0.5 text-xs text-zinc-400">
                  灵性
                </span>
                {result.goal.spark}
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
