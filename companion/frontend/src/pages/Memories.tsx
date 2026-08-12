import { useEffect, useState } from 'react'
import { Brain, MessageSquareText, Trash2 } from 'lucide-react'
import AppNav from '@/components/AppNav'
import { ClubBackground } from '@/components/ClubBackground'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  type MemoryEntry,
  type SummaryEntry,
  listMemories,
  deleteMemory,
  listSummaries,
} from '@/lib/api'

function formatTime(ts: number) {
  return new Date(ts * 1000).toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })
}

/** 记忆页：ta 记住了什么，可见、可删，不做黑盒 */
export default function Memories() {
  const [memories, setMemories] = useState<MemoryEntry[]>([])
  const [summaries, setSummaries] = useState<SummaryEntry[]>([])
  const [error, setError] = useState(false)

  useEffect(() => {
    Promise.all([listMemories(), listSummaries()])
      .then(([m, s]) => { setMemories(m); setSummaries(s) })
      .catch(() => setError(true))
  }, [])

  const handleDelete = async (id: string) => {
    await deleteMemory(id)
    setMemories((prev) => prev.filter((m) => m.id !== id))
  }

  return (
    <div className="relative isolate flex h-screen overflow-hidden bg-[#08080b] text-white">
      <ClubBackground />
      <AppNav />
      <main className="z-10 flex min-w-0 flex-1 flex-col">
        <header className="p-6 pb-2">
          <p className="text-[10px] tracking-[0.4em] text-white/35">MEMORIES</p>
          <h1 className="mt-1 font-serif text-2xl font-bold text-white">「 忧愈的记忆 」</h1>
          <p className="mt-1 text-sm text-white/50">
            ta 从对话里记住的关于你的事。都在这儿，随时可以删——记忆不该是黑盒。
          </p>
        </header>

        <ScrollArea className="flex-1 px-6 pb-6">
          {error && (
            <p className="mt-10 text-center text-white/45">后端未启动，看不到记忆哦</p>
          )}

          {/* 事实记忆 */}
          <section className="mx-auto mt-4 max-w-2xl">
            <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-white/70">
              <Brain className="h-4 w-4 text-pink-200/90" /> 关于你的事实（{memories.length}）
            </h2>
            {memories.length === 0 && !error && (
              <p className="rounded-xl border border-white/10 bg-white/[0.05] px-4 py-6 text-center text-sm text-white/45">
                还没有记忆。试着对 ta 说「我叫…」「我喜欢…」，ta 就会记住。
              </p>
            )}
            <div className="space-y-2">
              {memories.map((m) => (
                <div
                  key={m.id}
                  className="group flex items-center gap-3 rounded-xl border border-white/12 bg-white/[0.05] px-4 py-3 backdrop-blur-sm"
                >
                  <span className="flex-1 text-sm leading-relaxed text-white/85">{m.fact}</span>
                  <span className="shrink-0 text-xs text-white/40">{formatTime(m.created_at)}</span>
                  <button
                    onClick={() => handleDelete(m.id)}
                    title="删除这条记忆"
                    className="shrink-0 opacity-0 transition-opacity hover:!opacity-100 group-hover:opacity-60"
                  >
                    <Trash2 className="h-4 w-4 text-rose-300/80" />
                  </button>
                </div>
              ))}
            </div>
          </section>

          {/* 会话摘要 */}
          <section className="mx-auto mt-8 max-w-2xl">
            <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-white/70">
              <MessageSquareText className="h-4 w-4 text-pink-200/90" /> 会话摘要（{summaries.length}）
            </h2>
            {summaries.length === 0 && !error && (
              <p className="rounded-xl border border-white/10 bg-white/[0.05] px-4 py-6 text-center text-sm text-white/45">
                会话聊满 15 条后，ta 会自动把内容压缩成摘要存下来。
              </p>
            )}
            <div className="space-y-2">
              {summaries.map((s) => (
                <div key={s.session_id} className="rounded-xl border border-white/12 bg-white/[0.05] px-4 py-3 backdrop-blur-sm">
                  <div className="mb-1 flex items-center gap-2">
                    <span className="font-serif text-sm font-medium text-white">{s.title}</span>
                    <span className="text-xs text-white/40">
                      {s.msg_count} 条消息 · {formatTime(s.updated_at)}
                    </span>
                  </div>
                  <p className="text-sm leading-relaxed text-white/65">{s.summary}</p>
                </div>
              ))}
            </div>
          </section>
        </ScrollArea>
      </main>
    </div>
  )
}
