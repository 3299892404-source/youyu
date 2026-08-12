import Link from "next/link";
import Image from "next/image";
import {
  Heart,
  Moon,
  Layers,
  Crown,
  Brain,
  Mic,
  Users,
  Shield,
  Lightbulb,
  CloudRain,
  type LucideIcon,
} from "lucide-react";
import { ClubBackground } from "@/components/ClubBackground";
import { HomeGrowth } from "@/components/HomeGrowth";
import home from "@/data/home.json";

/** 图标在 JSON 里以字符串存储，这里做名称 → 组件的映射 */
const ICONS: Record<string, LucideIcon> = {
  heart: Heart,
  moon: Moon,
  layers: Layers,
  crown: Crown,
  brain: Brain,
  mic: Mic,
  users: Users,
  shield: Shield,
  lightbulb: Lightbulb,
  cloudRain: CloudRain,
};

/** 区块标题：「括号 + 英文小标」的俱乐部排版 */
function SectionTitle({ en, zh, sub }: { en: string; zh: string; sub?: string }) {
  return (
    <div className="text-center">
      <p className="text-[10px] tracking-[0.4em] text-white/35">{en}</p>
      <h2 className="mt-2 font-serif text-2xl font-bold tracking-tight text-white">
        「 {zh} 」
      </h2>
      {sub && <p className="mt-2 text-sm text-white/50">{sub}</p>}
    </div>
  );
}

export default function Home() {
  const { hero, coreSection, coreFeatures, goalsSection, goals, growthTeaser, modulesSection, modules, ticker } = home;

  return (
    /* 首页专属 Y2K 暗黑俱乐部风：dark 令牌 + 单色背景层 */
    <div className="dark relative isolate text-white">
      <ClubBackground />
      <div className="mx-auto max-w-6xl px-4">
        {/* Hero */}
        <section className="flex flex-col items-center gap-8 py-20 text-center sm:py-28">
          <p className="text-[10px] tracking-[0.5em] text-white/40">{hero.eyebrow}</p>
          {/* 忧愈 logo：银色蝴蝶 + 辉光圆环 */}
          <div className="relative">
            <div className="absolute inset-0 rounded-full bg-white/25 blur-2xl" aria-hidden />
            <Image
              src="/logo.png"
              alt="忧愈 YOUYU 品牌 Logo（银色蝴蝶）"
              width={112}
              height={112}
              className="relative h-28 w-28 rounded-full object-cover ring-2 ring-white/40 shadow-[0_0_40px_rgba(255,255,255,0.35)]"
              priority
            />
          </div>
          <div className="space-y-4">
            <h1 className="font-serif text-4xl font-bold tracking-tight sm:text-6xl">
              {hero.titleLines.map((line, i) => (
                <span key={i} className="text-chrome">
                  {i > 0 && <br />}
                  {line}
                </span>
              ))}
            </h1>
            <p className="font-serif text-sm italic tracking-widest text-white/45">
              {hero.subtitleEn}
            </p>
            <p className="mx-auto max-w-xl text-sm leading-relaxed text-white/60">
              {hero.description}
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-4">
            <Link href={hero.primaryCta.href} className="btn-club-primary rounded-full px-8 py-2.5 text-sm font-semibold">
              {hero.primaryCta.label}
            </Link>
            <Link href={hero.secondaryCta.href} className="btn-club-ghost rounded-full px-8 py-2.5 text-sm font-medium">
              {hero.secondaryCta.label}
            </Link>
          </div>

          {/* 我的成长：第一眼先看到自己（登录=真实等级卡，未登录=引导注册） */}
          <div className="w-full">
            <HomeGrowth fallback={growthTeaser} />
          </div>

          {/* 主视觉：NANA 风拼贴（AI 生成） */}
          <figure className="club-tape relative w-full max-w-3xl overflow-hidden rounded-xl border border-white/20 shadow-[0_0_48px_rgba(255,255,255,0.14)]">
            <Image
              src="/hero.jpg"
              alt="忧愈主视觉：黑白灰少女漫拼贴——蝴蝶、链条、拍立得与城市夜空"
              width={2048}
              height={1096}
              className="h-auto w-full object-cover"
              priority
            />
            <figcaption className="absolute bottom-2 right-3 text-[10px] tracking-[0.3em] text-white/50">
              {hero.figureCaption}
            </figcaption>
          </figure>
        </section>

        {/* 核心功能：回应台 + 人物蒸馏器（两大入口卡片） */}
        <section className="pb-4">
          <SectionTitle en={coreSection.en} zh={coreSection.zh} sub={coreSection.sub} />
          <div className="mt-12 grid gap-6 md:grid-cols-2">
            {coreFeatures.map((f) => (
              <Link
                key={f.title}
                href={f.href}
                className="club-tape group rounded-2xl border border-white/15 bg-white/[0.05] p-8 backdrop-blur-sm transition-all hover:border-white/40 hover:bg-white/[0.09] hover:shadow-[0_0_40px_rgba(255,255,255,0.14)]"
              >
                <p className="text-[10px] tracking-[0.3em] text-white/35">{f.en}</p>
                <h3 className="mt-2 font-serif text-2xl font-bold text-white">{f.title}</h3>
                <p className="mt-3 min-h-16 text-sm leading-relaxed text-white/55">{f.desc}</p>
                <span className="mt-4 inline-block text-sm font-medium text-white/80 transition-transform group-hover:translate-x-1">
                  {f.cta}
                </span>
              </Link>
            ))}
          </div>
        </section>

        {/* 四重目标 */}
        <section className="py-16">
          <SectionTitle en={goalsSection.en} zh={goalsSection.zh} sub={goalsSection.sub} />
          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {goals.map((g) => {
              const Icon = ICONS[g.icon] ?? Heart;
              return (
                <div
                  key={g.title}
                  className="club-tape rounded-xl border border-white/15 bg-white/[0.05] p-5 backdrop-blur-sm transition-all hover:border-white/35 hover:bg-white/[0.09] hover:shadow-[0_0_32px_rgba(255,255,255,0.12)]"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/40 bg-[linear-gradient(135deg,rgba(255,255,255,0.32),rgba(255,255,255,0.08))] shadow-[0_4px_14px_rgba(255,255,255,0.12),inset_0_1px_0_rgba(255,255,255,0.45)] backdrop-blur-sm">
                    <Icon className="h-5 w-5 text-white" strokeWidth={1.5} />
                  </div>
                  <p className="mt-4 text-[10px] tracking-[0.3em] text-white/35">{g.en}</p>
                  <h3 className="mt-1 font-serif font-semibold text-white">{g.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-white/55">{g.desc}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* 六大知识模块 */}
        <section className="py-16">
          <SectionTitle en={modulesSection.en} zh={modulesSection.zh} />
          <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {modules.map((m) => {
              const Icon = ICONS[m.icon] ?? Brain;
              return (
                <Link
                  key={m.label}
                  href="/knowledge"
                  className="flex items-center gap-3 rounded-xl border border-white/12 bg-white/[0.05] p-4 backdrop-blur-sm transition-all hover:border-white/35 hover:bg-white/[0.1]"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/35 bg-[linear-gradient(135deg,rgba(255,255,255,0.28),rgba(255,255,255,0.07))] backdrop-blur-sm">
                    <Icon className="h-4 w-4 text-white" strokeWidth={1.5} />
                  </div>
                  <span className="text-sm font-medium text-white/85">{m.label}</span>
                </Link>
              );
            })}
          </div>
        </section>

        {/* 底部跑马灯（网感 ticker） */}
        <section className="border-t border-white/10 py-5">
          <div className="overflow-hidden">
            <div className="flex w-max animate-[club-marquee_28s_linear_infinite] gap-8 text-xs tracking-widest text-white/40">
              {[...ticker, ...ticker].map((t, i) => (
                <span key={i} className="whitespace-nowrap">
                  [✦: {t} :] <span className="text-white/25">&gt;&gt;</span>
                </span>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
