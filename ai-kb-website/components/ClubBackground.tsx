/** Y2K 暗黑俱乐部风首页背景：黑白灰单色 + 银白辉光 + 蝴蝶/链条/爱心漂浮物 + 噪点颗粒。
 *  参考：陪玩圈冠歌卡视觉（ monochrome + 一抹粉/紫点缀 ）。 */
export function ClubBackground() {
  // filter: grayscale + 提亮，让 emoji 融入单色世界
  const mono = { filter: "grayscale(1) brightness(1.9)" } as const;
  const floats = [
    { ch: "🦋", x: "7%", y: "16%", size: "2.4rem", dur: "9s", delay: "0s", op: 0.6 },
    { ch: "🦋", x: "84%", y: "10%", size: "1.7rem", dur: "11s", delay: "1.2s", op: 0.4 },
    { ch: "🦋", x: "66%", y: "72%", size: "3rem", dur: "10s", delay: "2s", op: 0.55 },
    { ch: "⛓️", x: "26%", y: "6%", size: "1.8rem", dur: "12s", delay: "0.6s", op: 0.35 },
    { ch: "⛓️", x: "92%", y: "42%", size: "1.6rem", dur: "8s", delay: "1.8s", op: 0.3 },
    { ch: "🤍", x: "20%", y: "64%", size: "1.5rem", dur: "12s", delay: "0.4s", op: 0.4 },
    { ch: "🤍", x: "47%", y: "10%", size: "1.2rem", dur: "13s", delay: "3s", op: 0.3 },
    { ch: "✝️", x: "74%", y: "34%", size: "1.4rem", dur: "10s", delay: "2.2s", op: 0.3 },
  ];
  const sparkles = [
    { x: "14%", y: "30%", dur: "3.2s", delay: "0s" },
    { x: "38%", y: "12%", dur: "2.6s", delay: "0.8s" },
    { x: "58%", y: "26%", dur: "3.8s", delay: "1.4s" },
    { x: "79%", y: "58%", dur: "2.9s", delay: "0.5s" },
    { x: "30%", y: "80%", dur: "3.5s", delay: "2s" },
    { x: "88%", y: "82%", dur: "3s", delay: "1s" },
    { x: "50%", y: "90%", dur: "4s", delay: "2.6s" },
    { x: "8%", y: "55%", dur: "2.7s", delay: "1.7s" },
  ];
  return (
    <div aria-hidden className="club-noise absolute inset-0 -z-10 overflow-hidden bg-[#08080b]">
      {/* 单色基底：黑→深灰斜向渐变 */}
      <div className="absolute inset-0 bg-[linear-gradient(165deg,#101014_0%,#08080b_42%,#0e0e13_70%,#060608_100%)]" />
      {/* 银白辉光 + 一抹粉/紫点缀（克制，参考图主要靠白） */}
      <div className="absolute -top-40 left-1/4 h-[30rem] w-[30rem] rounded-full bg-white/[0.07] blur-[130px]" />
      <div className="absolute top-1/3 -right-40 h-[26rem] w-[26rem] rounded-full bg-pink-300/[0.08] blur-[120px]" />
      <div className="absolute bottom-0 -left-32 h-[24rem] w-[24rem] rounded-full bg-violet-300/[0.07] blur-[110px]" />
      {/* 细网格底纹（参考图的界面拼贴感） */}
      <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.04)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.04)_1px,transparent_1px)] bg-[size:52px_52px]" />
      {/* 漂浮元素（单色化处理） */}
      {floats.map((f, i) => (
        <span
          key={i}
          className="absolute animate-[float-y_10s_ease-in-out_infinite]"
          style={{
            ...mono,
            left: f.x,
            top: f.y,
            fontSize: f.size,
            opacity: f.op,
            animationDuration: f.dur,
            animationDelay: f.delay,
            textShadow: "0 0 22px rgba(255,255,255,0.5)",
          }}
        >
          {f.ch}
        </span>
      ))}
      {/* 星光闪烁 */}
      {sparkles.map((s, i) => (
        <span
          key={`s${i}`}
          className="absolute animate-[club-twinkle_3s_ease-in-out_infinite] text-white"
          style={{ left: s.x, top: s.y, fontSize: "0.7rem", animationDuration: s.dur, animationDelay: s.delay, textShadow: "0 0 12px rgba(255,255,255,0.9)" }}
        >
          ✦
        </span>
      ))}
      {/* 四角装饰竖排英文（参考图的排版感） */}
      <span className="absolute top-24 left-3 text-[10px] tracking-[0.35em] text-white/25 [writing-mode:vertical-lr]">
        EXCLUSIVE LIMITED
      </span>
      <span className="absolute bottom-24 right-3 text-[10px] tracking-[0.35em] text-white/25 [writing-mode:vertical-lr]">
        YOUYU · 治愈忧虑
      </span>
    </div>
  );
}
