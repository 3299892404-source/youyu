"use client";

import { useMemo, useState } from "react";
import {
  Brain,
  Mic,
  Users,
  Shield,
  Lightbulb,
  CloudRain,
  type LucideIcon,
} from "lucide-react";
import { ClubBackground } from "@/components/ClubBackground";
import {
  ALL_TAGS,
  KNOWLEDGE_ENTRIES,
  KNOWLEDGE_MODULES,
  type KnowledgeEntry,
  type KnowledgeModule,
} from "@/lib/knowledge-data";
import { cn } from "@/lib/utils";

/** 模块名 → 图标：模块清单在 data/knowledge.json，新增模块时在此补一行 */
const MODULE_ICONS: Record<string, LucideIcon> = {
  心理学与情绪管理: Brain,
  主播成长体系: Mic,
  团队与管理: Users,
  识人识事与防骗: Shield,
  个人成长与认知升级: Lightbulb,
  焦虑产物池: CloudRain,
};

export default function KnowledgePage() {
  const [activeModule, setActiveModule] = useState<KnowledgeModule | null>(null);
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [selected, setSelected] = useState<KnowledgeEntry | null>(null);

  const filtered = useMemo(
    () =>
      KNOWLEDGE_ENTRIES.filter(
        (e) =>
          (!activeModule || e.module === activeModule) &&
          (!activeTag || e.tags.includes(activeTag)),
      ),
    [activeModule, activeTag],
  );

  const related = useMemo(() => {
    if (!selected) return [];
    return KNOWLEDGE_ENTRIES.filter(
      (e) => e.id !== selected.id && e.tags.some((t) => selected.tags.includes(t)),
    ).slice(0, 3);
  }, [selected]);

  return (
    <div className="dark relative isolate min-h-[calc(100dvh-3.5rem)] text-white">
      <ClubBackground />
      <section className="relative mx-auto max-w-6xl px-4 py-10">
        <p className="text-[10px] tracking-[0.4em] text-white/35">KNOWLEDGE BASE</p>
        <h1 className="mt-1 font-serif text-2xl font-bold tracking-tight text-white">「 知识库 」</h1>
        <p className="mt-1 text-sm text-white/50">
          {KNOWLEDGE_ENTRIES.length} 条知识 · {KNOWLEDGE_MODULES.length} 大模块（Demo mock 数据，接入后端后为真实内容）
        </p>

        {/* 6 大模块入口 */}
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {KNOWLEDGE_MODULES.map((m) => {
            const count = KNOWLEDGE_ENTRIES.filter((e) => e.module === m).length;
            const active = activeModule === m;
            const Icon = MODULE_ICONS[m] ?? Brain;
            return (
              <button
                key={m}
                type="button"
                onClick={() => setActiveModule(active ? null : m)}
                aria-pressed={active}
                className={cn(
                  "rounded-xl border p-3 text-left backdrop-blur-sm transition-all",
                  active
                    ? "border-white/50 bg-white/[0.14] shadow-[0_0_24px_rgba(255,255,255,0.15)]"
                    : "border-white/12 bg-white/[0.05] hover:border-white/30 hover:bg-white/[0.09]",
                )}
              >
                <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/35 bg-[linear-gradient(135deg,rgba(255,255,255,0.28),rgba(255,255,255,0.07))]">
                  <Icon className="h-4 w-4 text-white" strokeWidth={1.5} />
                </div>
                <p className="mt-2 text-xs leading-snug font-medium text-white/85">{m}</p>
                <p className="mt-0.5 text-xs text-white/45">{count} 条</p>
              </button>
            );
          })}
        </div>

        {/* 标签云 */}
        <div className="mt-6 flex flex-wrap items-center gap-2">
          <span className="text-xs text-white/45">标签：</span>
          {ALL_TAGS.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setActiveTag(activeTag === t ? null : t)}
              aria-pressed={activeTag === t}
              className={cn(
                "rounded-full border px-2.5 py-1 text-xs transition-all",
                activeTag === t
                  ? "border-pink-200/60 bg-pink-200/15 text-pink-100"
                  : "border-white/15 text-white/50 hover:border-white/35 hover:text-white/80",
              )}
            >
              #{t}
            </button>
          ))}
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_360px]">
          {/* 条目列表 */}
          <div className="space-y-3">
            {filtered.length === 0 && (
              <p className="py-12 text-center text-sm text-white/45">
                没有符合条件的条目，换个筛选试试
              </p>
            )}
            {filtered.map((e) => (
              <button
                key={e.id}
                type="button"
                onClick={() => setSelected(e)}
                className={cn(
                  "w-full rounded-xl border p-4 text-left backdrop-blur-sm transition-all",
                  selected?.id === e.id
                    ? "border-white/50 bg-white/[0.12] shadow-[0_0_24px_rgba(255,255,255,0.12)]"
                    : "border-white/12 bg-white/[0.05] hover:border-white/30 hover:bg-white/[0.09]",
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-pink-200/90">{e.module}</span>
                  <span className="text-xs text-white/40">{e.date}</span>
                </div>
                <h3 className="mt-1.5 font-serif font-semibold text-white">{e.title}</h3>
                <p className="mt-1 line-clamp-2 text-sm text-white/55">{e.summary}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {e.tags.map((t) => (
                    <span key={t} className="rounded-full border border-white/10 bg-white/[0.07] px-2 py-0.5 text-xs text-white/50">
                      #{t}
                    </span>
                  ))}
                </div>
              </button>
            ))}
          </div>

          {/* 详情面板 */}
          <aside className="lg:sticky lg:top-20 lg:self-start">
            {selected ? (
              <div className="rounded-xl border border-white/15 bg-white/[0.06] p-5 backdrop-blur-sm">
                <span className="text-xs font-medium text-pink-200/90">{selected.module}</span>
                <h2 className="mt-1.5 font-serif text-lg font-bold text-white">{selected.title}</h2>
                <p className="mt-1 text-xs text-white/40">{selected.date}</p>
                <p className="mt-4 text-sm leading-relaxed text-white/75">{selected.summary}</p>
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {selected.tags.map((t) => (
                    <span key={t} className="rounded-full border border-white/10 bg-white/[0.07] px-2 py-0.5 text-xs text-white/50">
                      #{t}
                    </span>
                  ))}
                </div>

                {/* 关联推荐占位 */}
                <div className="mt-6 border-t border-white/12 pt-4">
                  <p className="text-xs font-medium text-white/45">🔗 关联推荐（按标签匹配，AI 推荐待接入）</p>
                  <div className="mt-2 space-y-2">
                    {related.map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => setSelected(r)}
                        className="w-full rounded-lg border border-white/10 bg-white/[0.07] px-3 py-2 text-left text-xs text-white/75 transition-colors hover:bg-white/[0.12]"
                      >
                        <span className="font-medium">{r.title}</span>
                        <span className="ml-1.5 text-white/40">{r.module}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-white/20 p-8 text-center text-sm text-white/45">
                点击左侧条目查看详情
                <br />
                <span className="text-xs text-white/35">含摘要、标签与关联推荐</span>
              </div>
            )}
          </aside>
        </div>
      </section>
    </div>
  );
}
