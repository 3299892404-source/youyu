import { useCallback, useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { ScrollArea } from '@/components/ui/scroll-area'
import { MessageCircle, Plus, Trash2, Send, Mic, MicOff, Volume2, VolumeX, Square } from 'lucide-react'
import AppNav from '@/components/AppNav'
import { ClubBackground } from '@/components/ClubBackground'
import { useVoice } from '@/hooks/useVoice'
import {
  type Session,
  type ChatMessage,
  type Citation,
  type CompanionState,
  type Nudge,
  listSessions,
  createSession,
  deleteSession,
  getMessages,
  getCompanionState,
  getNudges,
  streamChat,
} from '@/lib/api'

interface DisplayMessage extends ChatMessage {
  streaming?: boolean
  citations?: Citation[]
  safety?: boolean // E2 危机守护卡片
}

export default function Home() {
  const [sessions, setSessions] = useState<Session[]>([])
  const [activeId, setActiveId] = useState<string | null>(null)
  const [messages, setMessages] = useState<DisplayMessage[]>([])
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [voiceOn, setVoiceOn] = useState(true) // TTS 自动朗读开关
  const [interim, setInterim] = useState('') // ASR 识别中的临时文字
  const [companionState, setCompanionState] = useState<CompanionState | null>(null)
  const [nudges, setNudges] = useState<Nudge[]>([]) // D3 主动关怀气泡
  const bottomRef = useRef<HTMLDivElement>(null)
  const cancelRef = useRef<(() => void) | null>(null)
  const sendingRef = useRef(false)
  sendingRef.current = sending

  // D3：进入页面拉取主动关怀 + 每 10 分钟轮询（同类只保留一条，可手动关闭）
  useEffect(() => {
    let alive = true
    const pull = async () => {
      try {
        const list = await getNudges()
        if (!alive) return
        setNudges((prev) => {
          const next = [...prev]
          for (const n of list) {
            if (!next.some((x) => x.type === n.type)) next.push(n)
          }
          return next
        })
      } catch { /* 后端不可用时静默 */ }
    }
    pull()
    const timer = setInterval(pull, 10 * 60 * 1000)
    return () => { alive = false; clearInterval(timer) }
  }, [])

  // D2-2：拉取心情/好感度
  useEffect(() => {
    getCompanionState().then(setCompanionState).catch(() => {})
  }, [])

  // 初始加载会话列表；没有则自动建一个
  useEffect(() => {
    ;(async () => {
      try {
        let list = await listSessions()
        if (list.length === 0) {
          const s = await createSession()
          list = [s]
        }
        setSessions(list)
        setActiveId(list[0].id)
      } catch {
        setMessages([{ role: 'assistant', content: '后端未启动。请双击 companion/backend/start_server.bat' }])
      }
    })()
  }, [])

  // 切换会话时加载历史
  useEffect(() => {
    if (!activeId) return
    getMessages(activeId).then(setMessages).catch(() => setMessages([]))
  }, [activeId])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const refreshSessions = useCallback(async () => {
    setSessions(await listSessions())
  }, [])

  const handleSendRef = useRef<(override?: string) => void>(() => {})

  // 语音能力：识别出完整一句话时，空闲则自动发送、忙碌则填入输入框
  const voice = useVoice({
    onFinalTranscript: (t) => {
      setInterim('')
      if (sendingRef.current) setInput(t)
      else handleSendRef.current(t)
    },
    onInterim: setInterim,
  })

  const handleNew = async () => {
    const s = await createSession()
    await refreshSessions()
    setActiveId(s.id)
  }

  const handleDelete = async (id: string) => {
    await deleteSession(id)
    const list = await listSessions()
    setSessions(list)
    if (activeId === id) setActiveId(list[0]?.id ?? null)
  }

  const handleSend = (override?: string) => {
    const content = (override ?? input).trim()
    if (!content || !activeId || sendingRef.current) return
    setInput('')
    setInterim('')
    setSending(true)
    setMessages((prev) => [...prev, { role: 'user', content }, { role: 'assistant', content: '', streaming: true }])

    let reply = '' // 累计完整回复，结束后 TTS 朗读
    cancelRef.current = streamChat(activeId, content, {
      onDelta: (delta) => {
        reply += delta
        setMessages((prev) => {
          const next = [...prev]
          const last = next[next.length - 1]
          next[next.length - 1] = { ...last, content: last.content + delta }
          return next
        })
      },
      onCitations: (citations) =>
        setMessages((prev) => {
          const next = [...prev]
          next[next.length - 1] = { ...next[next.length - 1], citations }
          return next
        }),
      onState: setCompanionState, // D2-2：回复完成后后端推送最新心情/好感度
      onSafety: (text) =>
        // E2 危机守护：在 AI 回复前插入守护卡片（热线与求助资源）
        setMessages((prev) => {
          const next = [...prev]
          next.splice(next.length - 1, 0, { role: 'assistant', content: text, safety: true })
          return next
        }),
      onDone: () => {
        setMessages((prev) => {
          const next = [...prev]
          next[next.length - 1] = { ...next[next.length - 1], streaming: false }
          return next
        })
        setSending(false)
        refreshSessions()
        if (voiceOn && reply) voice.speak(reply) // 朗读完整回复，同时驱动口型
      },
      onError: (err) => {
        setMessages((prev) => {
          const next = [...prev]
          next[next.length - 1] = { role: 'assistant', content: `⚠️ ${err}` }
          return next
        })
        setSending(false)
      },
    })
  }
  handleSendRef.current = handleSend

  return (
    <div className="relative isolate flex h-screen overflow-hidden bg-[#08080b] text-white">
      <ClubBackground />
      <AppNav />
      {/* 侧边栏 */}
      <aside className="z-10 flex w-64 shrink-0 flex-col border-r border-white/10 bg-black/30 backdrop-blur">
        <div className="border-b border-white/10 p-4">
          <h1 className="flex items-center gap-2 text-lg font-bold">
            <img src="/logo.png" alt="忧愈 Logo" className="h-7 w-7 rounded-full object-cover ring-1 ring-white/40 shadow-[0_0_14px_rgba(255,255,255,0.35)]" />
            <span className="text-chrome">忧愈 YOUYU</span>
          </h1>
          <p className="mt-1 text-xs text-white/45">治愈忧虑 · 你的情感陪伴伙伴</p>
        </div>
        <div className="p-3">
          <Button onClick={handleNew} className="btn-club-primary w-full rounded-full font-semibold">
            <Plus className="mr-1 h-4 w-4" /> 新对话
          </Button>
        </div>
        <ScrollArea className="flex-1 px-3">
          {sessions.map((s) => (
            <div
              key={s.id}
              onClick={() => setActiveId(s.id)}
              className={`group mb-1 flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm transition-colors ${
                s.id === activeId
                  ? 'border border-white/25 bg-white/[0.12] text-white'
                  : 'text-white/55 hover:bg-white/[0.07] hover:text-white/85'
              }`}
            >
              <MessageCircle className="h-4 w-4 shrink-0 opacity-60" />
              <span className="flex-1 truncate">{s.title}</span>
              <button
                onClick={(e) => { e.stopPropagation(); handleDelete(s.id) }}
                className="opacity-0 transition-opacity hover:!opacity-100 group-hover:opacity-60"
                title="删除会话"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </ScrollArea>
      </aside>

      {/* 聊天主区 */}
      <main className="z-10 flex min-w-0 flex-1 flex-col">
        <ScrollArea className="flex-1 p-6">
          <div className="mx-auto max-w-2xl space-y-4">
            {messages.length === 0 && nudges.length === 0 && (
              <div className="mt-24 text-center text-white/40">
                <img src="/logo.png" alt="忧愈" className="mx-auto mb-4 h-14 w-14 rounded-full object-cover opacity-80 ring-1 ring-white/30" />
                <p className="text-lg text-white/70">今天过得怎么样？</p>
                <p className="mt-2 text-sm">说什么都可以，我在听。</p>
              </div>
            )}
            {/* D3 主动关怀气泡：可手动关闭，不入聊天记录 */}
            {nudges.map((n) => (
              <div key={n.type} className="flex justify-start">
                <div className="relative max-w-[80%] rounded-2xl rounded-bl-sm border border-pink-200/30 bg-pink-200/[0.08] px-4 py-3 leading-relaxed text-white/90 backdrop-blur-sm">
                  <span className="mr-1.5">{n.emoji}</span>
                  {n.text}
                  <button
                    onClick={() => setNudges((prev) => prev.filter((x) => x.type !== n.type))}
                    title="知道了"
                    className="absolute -right-2 -top-2 flex h-5 w-5 items-center justify-center rounded-full border border-white/20 bg-[#15151a] text-xs text-white/50 hover:text-white/85"
                  >
                    ✕
                  </button>
                </div>
              </div>
            ))}
            {messages.map((m, i) =>
              m.safety ? (
                /* E2 危机守护卡片：暖色描边 + 热线高亮，与普通回复视觉区分 */
                <div key={i} className="flex justify-center">
                  <div className="w-full max-w-[92%] whitespace-pre-wrap rounded-2xl border border-rose-300/40 bg-rose-400/[0.10] px-5 py-4 leading-relaxed text-rose-100/95 shadow-[0_0_30px_rgba(251,113,133,0.10)] backdrop-blur-sm">
                    <p className="mb-2 text-xs font-semibold tracking-widest text-rose-200/80">🫂 守护模式 · 你不是一个人</p>
                    {m.content}
                  </div>
                </div>
              ) : (
              <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[80%] whitespace-pre-wrap rounded-2xl px-4 py-3 leading-relaxed ${
                    m.role === 'user'
                      ? 'rounded-br-sm bg-[linear-gradient(180deg,#fafafa,#d4d4d8_60%,#9a9aa2)] text-stone-900 shadow-[0_6px_20px_rgba(255,255,255,0.18)]'
                      : 'rounded-bl-sm border border-white/15 bg-white/[0.06] text-white/90 backdrop-blur-sm'
                  }`}
                >
                  {m.content}
                  {m.streaming && <span className="ml-1 inline-block h-4 w-2 animate-pulse rounded-sm bg-white/80" />}
                  {m.citations && m.citations.length > 0 && (
                    <div className="mt-3 space-y-1.5 border-t border-white/15 pt-2">
                      <p className="text-xs text-white/45">📚 来自你的知识库：</p>
                      {m.citations.map((c) => (
                        <div key={c.id} className="rounded-lg border border-white/10 bg-white/[0.07] px-3 py-1.5 text-xs">
                          <span className="font-medium text-pink-200/90">{c.module}</span>
                          <span className="mx-1.5 text-white/30">·</span>
                          <span className="text-white/75">{c.title}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
              )
            )}
            <div ref={bottomRef} />
          </div>
        </ScrollArea>

        {/* 输入区 */}
        <div className="border-t border-white/10 bg-black/30 p-4 backdrop-blur">
          <div className="mx-auto max-w-2xl">
            {interim && (
              <p className="mb-2 text-xs italic text-white/45">🎙️ 识别中：{interim}</p>
            )}
            <div className="flex items-end gap-2">
              <Textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault()
                    handleSend()
                  }
                }}
                placeholder={voice.listening ? '正在听你说话…' : '说点什么吧…（Enter 发送，Shift+Enter 换行）'}
                className="max-h-40 min-h-[52px] resize-none rounded-xl border-white/20 bg-white/[0.06] text-white placeholder-white/35 backdrop-blur-sm focus-visible:border-white/45 focus-visible:ring-0"
                disabled={sending}
              />
              {voice.asrSupported && (
                <Button
                  onClick={voice.toggleListening}
                  title={voice.listening ? '停止语音输入' : '语音输入'}
                  className={`h-[52px] w-[52px] shrink-0 rounded-full ${
                    voice.listening
                      ? 'animate-pulse bg-rose-400/80 text-stone-900 hover:bg-rose-300'
                      : 'btn-club-ghost'
                  }`}
                >
                  {voice.listening ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
                </Button>
              )}
              <Button
                onClick={() => handleSend()}
                disabled={sending || !input.trim()}
                className="btn-club-primary h-[52px] w-[52px] shrink-0 rounded-full"
              >
                <Send className="h-5 w-5" />
              </Button>
            </div>
          </div>
        </div>
      </main>

      {/* 形象 + 语音控制面板 */}
      <aside className="z-10 hidden w-60 shrink-0 flex-col border-l border-white/10 bg-black/30 backdrop-blur lg:flex">
        {companionState && (
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-3 text-sm text-white/75">
            <span title={`心情 ${companionState.mood}（${companionState.mood_label}）`}>
              {companionState.mood_emoji} {companionState.mood_label}
            </span>
            <span className="text-pink-200/90" title={`好感度 ${companionState.affinity}`}>
              ❤️ {Math.round(companionState.affinity)}
            </span>
          </div>
        )}
        <div className="flex min-h-0 flex-1 items-center justify-center p-6">
          {/* 品牌位（原 Live2D 形象已按需求移除）：蝴蝶 logo 呼吸灯 */}
          <div className="text-center">
            <div className="relative mx-auto h-28 w-28">
              <div className="absolute inset-0 animate-ping rounded-full bg-white/[0.07] [animation-duration:3.5s]" />
              <img
                src="/logo.png"
                alt="忧愈蝴蝶"
                className="relative h-28 w-28 rounded-full object-cover opacity-90 ring-1 ring-white/30 shadow-[0_0_40px_rgba(255,255,255,0.18)]"
              />
            </div>
            <p className="mt-4 font-serif text-sm font-semibold tracking-wide text-white/75">忧愈 YOUYU</p>
            <p className="mt-1 text-[11px] text-white/40">治愈忧虑 · 一直在线</p>
          </div>
        </div>
        <div className="space-y-2 border-t border-white/10 p-3">
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => { voice.interrupt(); setVoiceOn(!voiceOn) }}
              title={voiceOn ? '关闭自动朗读' : '开启自动朗读'}
              className="btn-club-ghost flex-1"
            >
              {voiceOn ? <Volume2 className="mr-1 h-4 w-4" /> : <VolumeX className="mr-1 h-4 w-4" />}
              {voiceOn ? '朗读中' : '已静音'}
            </Button>
            {voice.speaking && (
              <Button
                variant="outline"
                size="sm"
                onClick={voice.interrupt}
                title="打断朗读"
                className="border-rose-200/40 text-rose-200 hover:bg-rose-200/10"
              >
                <Square className="h-4 w-4" />
              </Button>
            )}
          </div>
          {!voice.asrSupported && (
            <p className="text-center text-[11px] text-white/40">当前浏览器不支持语音输入（推荐 Chrome/Edge）</p>
          )}
        </div>
      </aside>
    </div>
  )
}
