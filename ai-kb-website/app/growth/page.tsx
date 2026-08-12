"use client";

import { useState } from "react";
import { Flame, Medal, Lock, Sparkles, Trophy, Star, Award, type LucideIcon } from "lucide-react";
import { ClubBackground } from "@/components/ClubBackground";
import { cn } from "@/lib/utils";
import growth from "@/data/growth.json";

// 数据存于 data/growth.json（逻辑与数据分离），这里只做图标映射与交互
const LEVEL = growth.level;
const FUEL_BASE = growth.fuelBaseCount;

const BADGE_ICONS: Record<string, LucideIcon> = {
  flame: Flame,
  medal: Medal,
  sparkles: Sparkles,
  star: Star,
  award: Award,
  trophy: Trophy,
};

const BADGES = growth.badges.map((b) => ({ ...b, Icon: BADGE_ICONS[b.icon] ?? Medal }));

const ACHIEVEMENTS = growth.achievements;

interface FuelEntry {
  content: string;
  time: string;
}

export default function GrowthPage() {
  const [fuel, setFuel] = useState<FuelEntry[]>([]);
  const [draft, setDraft] = useState("");
  const [justAdded, setJustAdded] = useState(false);

  const fuelCount = FUEL_BASE + fuel.length; // FUEL_BASE = mock 基数
  const progress = Math.min(100, Math.round((LEVEL.current / LEVEL.target) * 100));

  const handleSubmit = () => {
    const content = draft.trim();
    if (!content) return;
    setFuel((prev) => [
      { content, time: new Date().toLocaleString("zh-CN", { hour12: false }) },
      ...prev,
    ]);
    setDraft("");
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 3000);
  };

  return (
    <div className="dark relative isolate min-h-[calc(100dvh-3.5rem)] text-white">
      <ClubBackground />
      <section className="relative mx-auto max-w-4xl px-4 py-10">
        <p className="text-[10px] tracking-[0.4em] text-white/35">GROWING UP</p>
        <h1 className="mt-1 font-serif text-2xl font-bold tracking-tight text-white">「 成长中心 」</h1>
        <p className="mt-1 text-sm text-white/50">每一次记录都是打怪升级（数据为 Demo 占位）</p>

        {/* 等级与进度 */}
        <div className="club-tape mt-8 rounded-2xl border border-white/15 bg-white/[0.05] p-6 backdrop-blur-sm sm:p-8">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-white/40 bg-[linear-gradient(135deg,rgba(255,255,255,0.35),rgba(255,255,255,0.1))] font-serif text-xl font-bold text-white shadow-[0_0_28px_rgba(255,255,255,0.2)]">
                Lv.{LEVEL.level}
              </div>
              <div>
                <p className="font-serif font-bold text-white">知识库建造者</p>
                <p className="text-sm text-white/50">
                  {LEVEL.current} / {LEVEL.target} 条 · 距 Lv.{LEVEL.level + 1} 还需 {LEVEL.target - LEVEL.current} 条
                </p>
              </div>
            </div>
            <p className="text-chrome font-serif text-2xl font-bold">{progress}%</p>
          </div>
          <div
            className="mt-4 h-3 overflow-hidden rounded-full bg-white/10"
            role="progressbar"
            aria-valuenow={progress}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`知识库成长进度 ${progress}%`}
          >
            <div
              className="h-full rounded-full bg-[linear-gradient(90deg,#fafafa,#d4d4d8_60%,#f9a8d4)] shadow-[0_0_14px_rgba(255,255,255,0.5)] transition-all"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        {/* 等级徽章 */}
        <h2 className="mt-10 font-serif font-bold text-white">等级徽章</h2>
        <div className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-6">
          {BADGES.map((b) => (
            <div
              key={b.label}
              className={cn(
                "flex flex-col items-center gap-2 rounded-xl border p-3 text-center backdrop-blur-sm",
                b.unlocked
                  ? "border-white/30 bg-white/[0.08] shadow-[0_0_18px_rgba(255,255,255,0.1)]"
                  : "border-white/10 opacity-40",
              )}
            >
              <div
                className={cn(
                  "flex h-10 w-10 items-center justify-center rounded-full border",
                  b.unlocked
                    ? "border-white/45 bg-[linear-gradient(135deg,rgba(255,255,255,0.35),rgba(255,255,255,0.1))]"
                    : "border-white/20 bg-white/[0.05]",
                )}
              >
                {b.unlocked ? (
                  <b.Icon className="h-5 w-5 text-white" strokeWidth={1.5} />
                ) : (
                  <Lock className="h-4 w-4 text-white/60" strokeWidth={1.5} />
                )}
              </div>
              <p className="text-xs leading-snug text-white/80">{b.label}</p>
              <p className="text-xs text-white/40">{b.unlocked ? "已获得" : "未解锁"}</p>
            </div>
          ))}
        </div>

        {/* 成就墙 */}
        <h2 className="mt-10 font-serif font-bold text-white">成就墙</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {ACHIEVEMENTS.map((a) => (
            <div
              key={a.title}
              className={cn(
                "flex items-center gap-3 rounded-xl border p-4 backdrop-blur-sm",
                a.unlocked
                  ? "border-white/15 bg-white/[0.06]"
                  : "border-dashed border-white/15 opacity-40",
              )}
            >
              <span className="text-xl" style={{ filter: "grayscale(1) brightness(1.8)" }}>
                {a.unlocked ? "🏅" : "🔒"}
              </span>
              <div>
                <p className="text-sm font-medium text-white/85">{a.title}</p>
                <p className="text-xs text-white/40">{a.unlocked ? a.date : "未达成"}</p>
              </div>
            </div>
          ))}
        </div>

        {/* 焦虑产物池 · 特殊燃料通道 */}
        <div className="mt-10 rounded-2xl border border-pink-200/25 bg-pink-200/[0.06] p-6 backdrop-blur-sm">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-serif font-bold text-white">焦虑产物池 🔥</h2>
              <p className="mt-1 text-sm text-white/55">
                脑子停不下来的时候，把念头倒在这里。每一条都是燃料，不评判、不整理、先写下来。
              </p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-bold text-pink-100">{fuelCount}</p>
              <p className="text-xs text-white/45">燃料</p>
            </div>
          </div>

          <div className="mt-4 flex items-end gap-2">
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  handleSubmit();
                }
              }}
              placeholder="现在脑子里在转什么？写下来…（Enter 投入燃料池）"
              aria-label="焦虑产物池录入框"
              rows={2}
              className="max-h-32 min-h-[52px] flex-1 resize-none rounded-xl border border-white/20 bg-white/[0.06] px-3 py-2.5 text-sm text-white placeholder-white/35 outline-none backdrop-blur-sm focus-visible:border-pink-200/50"
            />
            <button
              type="button"
              onClick={handleSubmit}
              disabled={!draft.trim()}
              className="btn-club-primary h-[52px] shrink-0 rounded-full px-6 text-sm font-semibold disabled:opacity-40"
            >
              投入燃料
            </button>
          </div>
          {justAdded && (
            <p className="mt-2 text-xs font-medium text-pink-100">
              🔥 +1 燃料！这个念头已经被接住了，它不会再白白消耗你。
            </p>
          )}

          {/* 本次会话录入的燃料（Demo 仅存内存，刷新清空） */}
          {fuel.length > 0 && (
            <div className="mt-4 space-y-2 border-t border-pink-200/15 pt-4">
              <p className="text-xs text-white/45">
                本次投入（Demo 暂存于页面内存，接入后端后持久化）：
              </p>
              {fuel.map((f, i) => (
                <div key={i} className="rounded-lg border border-white/10 bg-white/[0.06] px-3 py-2 text-sm text-white/80">
                  {f.content}
                  <span className="ml-2 text-xs text-white/40">{f.time}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
