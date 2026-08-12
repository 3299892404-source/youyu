import { useEffect, useRef, useState } from 'react'
import Avatar, { type AvatarHandle } from '@/components/Avatar'
import { type CompanionState, getCompanionState } from '@/lib/api'

/** 桌宠模式（D4）：透明窗口里只有形象 + 心情气泡。顶部细条可拖动，右键呼出菜单。 */
export default function Pet() {
  const avatarRef = useRef<AvatarHandle | null>(null)
  const [state, setState] = useState<CompanionState | null>(null)
  const [error, setError] = useState<string | null>(null)

  // 心情状态：进窗拉一次，之后每 30s 同步（桌宠常驻，轮询保持新鲜）
  useEffect(() => {
    const pull = () => getCompanionState().then(setState).catch(() => {})
    pull()
    const timer = setInterval(pull, 30_000)
    return () => clearInterval(timer)
  }, [])
  useEffect(() => {
    if (state) avatarRef.current?.setMood(state.mood)
  }, [state])

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden select-none">
      {/* 拖动条：透明但可拖拽移动窗口 */}
      <div
        className="h-6 w-full shrink-0 cursor-move"
        style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}
        title="按住拖动我"
      />
      {/* 心情气泡 */}
      {state && (
        <div className="mx-auto w-fit rounded-full bg-white/85 px-3 py-1 text-xs shadow-sm backdrop-blur">
          {state.mood_emoji} {state.mood_label} · ❤️ {Math.round(state.affinity)}
        </div>
      )}
      {/* 形象本体 */}
      <div className="min-h-0 flex-1">
        {error ? (
          <p className="mt-16 text-center text-xs text-stone-500">形象加载失败：{error}</p>
        ) : (
          <Avatar onReady={(h) => { avatarRef.current = h }} onError={setError} />
        )}
      </div>
      <p className="pb-1 text-center text-[10px] text-stone-500/70">点我互动 · 右键菜单</p>
    </div>
  )
}
