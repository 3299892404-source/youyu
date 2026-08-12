"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getToken, getUser } from "@/lib/auth";

const API_BASE = "http://127.0.0.1:8000";

interface Growth {
  xp: number;
  level: number;
  role_label: string;
  title: string; // 如「玩家 Lv.8」
  xp_into_level: number;
  xp_for_next: number;
  progress: number; // 0-100
  bonds_count: number;
  pending_incoming: number;
}

interface FallbackTeaser {
  en: string;
  title: string;
  desc: string;
  ctaLabel: string;
  ctaHref: string;
}

/**
 * 首页成长卡：登录后展示真实 XP / 等级 / 关系数；
 * 未登录时展示占位文案引导去选身份注册。
 */
export function HomeGrowth({ fallback }: { fallback: FallbackTeaser }) {
  const [growth, setGrowth] = useState<Growth | null>(null);
  const [username, setUsername] = useState("");
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    const u = getUser();
    const token = getToken();
    if (!u || !token) {
      setChecked(true);
      return;
    }
    setUsername(u.username);
    fetch(`${API_BASE}/api/growth/me`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => r.json())
      .then((d) => {
        if (!d.error) setGrowth(d as Growth);
      })
      .catch(() => {})
      .finally(() => setChecked(true));
  }, []);

  /* 未登录：引导注册 */
  if (checked && !growth) {
    return (
      <section className="py-16">
        <div className="rounded-2xl border border-white/15 bg-white/[0.04] p-8 text-center backdrop-blur-sm sm:p-10">
          <p className="text-[10px] tracking-[0.4em] text-white/35">GROWING UP</p>
          <h2 className="mt-2 font-serif text-xl font-bold text-white">你的成长，从这里开始记录</h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-white/50">
            聊天、用回应台、蒸馏人物都会积累经验值，一级一级升上去；
            还能拜师、绑关系，找到和你同行的人。
          </p>
          <Link
            href="/welcome"
            className="btn-club-primary mt-6 inline-block rounded-full px-8 py-2.5 text-sm font-semibold"
          >
            选择身份，加入忧愈 →
          </Link>
        </div>
      </section>
    );
  }

  if (!growth) return null; // 检测中不闪烁

  return (
    <section className="py-16">
      <div className="rounded-2xl border border-white/15 bg-white/[0.04] p-8 backdrop-blur-sm sm:p-10">
        <div className="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
          <div>
            <p className="text-[10px] tracking-[0.4em] text-white/35">MY GROWTH</p>
            <h2 className="mt-2 flex flex-wrap items-center gap-3">
              <span className="text-chrome font-serif text-3xl font-bold">{username}</span>
              <span className="rounded-full border border-white/30 bg-white/10 px-3 py-1 text-xs font-medium text-white/85">
                {growth.title}
              </span>
            </h2>
            <p className="mt-2 text-sm text-white/50">
              这是专属于你的空间，每一次使用都在积累经验，继续升级吧
            </p>
          </div>
          <Link
            href="/bond"
            className="btn-club-primary relative rounded-full px-6 py-2 text-sm font-semibold"
          >
            我的关系 →
            {growth.pending_incoming > 0 && (
              <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-rose-400 text-[10px] font-bold text-black">
                {growth.pending_incoming}
              </span>
            )}
          </Link>
        </div>

        <div className="mt-8 grid grid-cols-3 gap-4">
          <div className="rounded-xl border border-white/10 bg-white/[0.05] p-4 text-center">
            <p className="text-chrome font-serif text-2xl font-bold">{growth.xp}</p>
            <p className="mt-1 text-xs text-white/45">累计经验</p>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/[0.05] p-4 text-center">
            <p className="text-chrome font-serif text-2xl font-bold">Lv.{growth.level}</p>
            <p className="mt-1 text-xs text-white/45">当前等级</p>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/[0.05] p-4 text-center">
            <p className="text-chrome font-serif text-2xl font-bold">{growth.bonds_count}</p>
            <p className="mt-1 text-xs text-white/45">已结关系</p>
          </div>
        </div>

        {/* 经验条 */}
        <div className="mt-6">
          <div className="flex justify-between text-xs text-white/45">
            <span>Lv.{growth.level}</span>
            <span>
              距 Lv.{growth.level + 1} 还需 {growth.xp_for_next - growth.xp_into_level} 经验
            </span>
          </div>
          <div
            className="mt-2 h-2 overflow-hidden rounded-full bg-white/10"
            role="progressbar"
            aria-valuenow={growth.progress}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`成长进度 ${growth.progress}%`}
          >
            <div
              className="h-full rounded-full bg-[linear-gradient(90deg,#fafafa,#d4d4d8_60%,#f9a8d4)] shadow-[0_0_12px_rgba(255,255,255,0.5)] transition-all"
              style={{ width: `${growth.progress}%` }}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
