import { useEffect, useState } from 'react'
import { RefreshCw, Search, Users as UsersIcon } from 'lucide-react'
import AppNav from '@/components/AppNav'
import { ClubBackground } from '@/components/ClubBackground'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Button } from '@/components/ui/button'
import {
  adminUserDetail,
  adminPersonaDetail,
  listUsers,
  type AdminUserDetail,
  type PersonaSummary,
  type UserEntry,
} from '@/lib/api'

const ROLE_STYLE: Record<UserEntry['role'], { icon: string; cls: string }> = {
  player: { icon: '🎮', cls: 'border-sky-200/35 bg-sky-200/[0.08] text-sky-100/90' },
  streamer: { icon: '🎤', cls: 'border-pink-200/35 bg-pink-200/[0.08] text-pink-100/90' },
  manager: { icon: '🛡️', cls: 'border-amber-200/35 bg-amber-200/[0.08] text-amber-100/90' },
}

const DANGER_BADGE: Record<string, string> = {
  低: 'border-white/25 text-white/50',
  中: 'border-amber-200/40 text-amber-200/90',
  高: 'border-rose-300/50 text-rose-200/90',
}

/** 蒸馏画像完整 JSON（字段都来自蒸馏器输出，宽松定义防御渲染） */
interface PersonaProfileJson {
  reply_to_user?: string
  profile?: { label?: string; age_range?: string; vibe?: string; traits?: string[]; summary?: string }
  top_words?: { word: string; count: number }[]
  how_he_thinks?: string[]
  what_he_cares?: string[]
  deep_reading?: { attachment?: string; fear?: string; desire?: string; origin?: string }
  trust_score?: number
  trust_reason?: string
  intimacy_score?: number
  intimacy_reason?: string
  dark_side?: { trait: string; evidence?: string; danger?: string }[]
  handling?: { scenario: string; strategy?: string; boundary?: string }[]
  strategies?: { topic: string; answer?: string; challenge?: string; ask?: string }[]
}

function fmtTime(ts: number): string {
  if (!ts) return '—'
  const d = new Date(ts * 1000)
  const diff = Date.now() - d.getTime()
  if (diff < 60_000) return '刚刚'
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)} 分钟前`
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)} 小时前`
  return d.toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' })
}

function MiniBar({ value, cls }: { value: number; cls: string }) {
  return (
    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
      <div className={`h-full rounded-full ${cls}`} style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
    </div>
  )
}

/** 完整画像渲染（管理端查看用，字段缺啥跳啥） */
function FullProfile({ p }: { p: PersonaProfileJson }) {
  return (
    <div className="space-y-4 text-xs leading-relaxed">
      {/* 特征标签 */}
      {!!p.profile?.traits?.length && (
        <div className="flex flex-wrap gap-1.5">
          {p.profile.traits.map((t, i) => (
            <span key={i} className="rounded-full border border-white/20 px-2 py-0.5 text-white/70">{t}</span>
          ))}
        </div>
      )}

      {/* 评分理由 */}
      {(p.trust_reason || p.intimacy_reason) && (
        <div className="grid gap-2 sm:grid-cols-2">
          {p.trust_reason && (
            <div className="rounded-lg bg-white/[0.04] p-2.5">
              <p className="mb-0.5 text-sky-200/70">信任 {p.trust_score} · 理由</p>
              <p className="text-white/55">{p.trust_reason}</p>
            </div>
          )}
          {p.intimacy_reason && (
            <div className="rounded-lg bg-white/[0.04] p-2.5">
              <p className="mb-0.5 text-rose-200/70">亲密 {p.intimacy_score} · 理由</p>
              <p className="text-white/55">{p.intimacy_reason}</p>
            </div>
          )}
        </div>
      )}

      {/* 他怎么想 / 在意什么 */}
      <div className="grid gap-2 sm:grid-cols-2">
        {!!p.how_he_thinks?.length && (
          <div className="rounded-lg bg-white/[0.04] p-2.5">
            <p className="mb-1 text-white/40">他怎么想</p>
            <ul className="space-y-1 text-white/60">{p.how_he_thinks.map((t, i) => <li key={i}>· {t}</li>)}</ul>
          </div>
        )}
        {!!p.what_he_cares?.length && (
          <div className="rounded-lg bg-white/[0.04] p-2.5">
            <p className="mb-1 text-white/40">他在意什么</p>
            <ul className="space-y-1 text-white/60">{p.what_he_cares.map((t, i) => <li key={i}>· {t}</li>)}</ul>
          </div>
        )}
      </div>

      {/* 深层解读 */}
      {p.deep_reading && (
        <div className="rounded-lg border border-violet-200/15 bg-violet-300/[0.05] p-2.5">
          <p className="mb-1 text-violet-200/70">深层解读（推测）</p>
          <div className="space-y-1 text-white/60">
            {p.deep_reading.attachment && <p>依恋类型：{p.deep_reading.attachment}</p>}
            {p.deep_reading.fear && <p>核心恐惧：{p.deep_reading.fear}</p>}
            {p.deep_reading.desire && <p>核心渴望：{p.deep_reading.desire}</p>}
            {p.deep_reading.origin && <p>经历线索：{p.deep_reading.origin}</p>}
          </div>
        </div>
      )}

      {/* 阴暗面（带依据与相处之道） */}
      {!!p.dark_side?.length && (
        <div className="space-y-2">
          <p className="text-rose-200/60">阴暗面</p>
          {p.dark_side.map((d, i) => (
            <div key={i} className="rounded-lg border border-rose-300/15 bg-rose-400/[0.05] p-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-rose-100/90">{d.trait}</span>
                {d.danger && (
                  <span className={`rounded-full border px-1.5 py-0 text-[10px] ${DANGER_BADGE[d.danger]}`}>风险 {d.danger}</span>
                )}
              </div>
              {d.evidence && <p className="mt-1 text-white/45">依据：{d.evidence}</p>}
              {p.handling?.[i]?.strategy && (
                <p className="mt-1 text-white/60">相处：{p.handling[i].strategy}</p>
              )}
              {p.handling?.[i]?.boundary && (
                <p className="mt-0.5 text-rose-200/70">底线：{p.handling[i].boundary}</p>
              )}
            </div>
          ))}
        </div>
      )}

      {/* 应答策略 */}
      {!!p.strategies?.length && (
        <div className="rounded-lg bg-white/[0.04] p-2.5">
          <p className="mb-1 text-white/40">应答策略</p>
          <div className="space-y-1.5 text-white/60">
            {p.strategies.map((s, i) => (
              <p key={i}>· {s.topic}{s.answer ? `：${s.answer}` : ''}</p>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

/** 单个用户的展开详情：等级 / 关系 / 身边人档案 */
function UserDetail({ uid }: { uid: string }) {
  const [detail, setDetail] = useState<AdminUserDetail | null>(null)
  const [openPersona, setOpenPersona] = useState<string | null>(null)
  const [profiles, setProfiles] = useState<Record<string, PersonaProfileJson>>({})

  useEffect(() => {
    adminUserDetail(uid).then((d) => setDetail(d))
  }, [uid])

  if (!detail) return <p className="px-4 py-3 text-xs text-white/40">加载中……</p>
  if (detail.error) return <p className="px-4 py-3 text-xs text-rose-200">{detail.error}</p>

  const togglePersona = async (p: PersonaSummary) => {
    if (openPersona === p.id) {
      setOpenPersona(null)
      return
    }
    setOpenPersona(p.id)
    if (!profiles[p.id]) {
      const full = await adminPersonaDetail(uid, p.id)
      if (!full.error) {
        setProfiles((prev) => ({ ...prev, [p.id]: full.profile as PersonaProfileJson }))
      }
    }
  }

  return (
    <div className="space-y-4 border-t border-white/10 px-4 py-4">
      {/* 成长 */}
      {detail.growth && (
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
          <span className="font-serif font-bold">{detail.growth.title}</span>
          <span className="text-white/50">经验 {detail.growth.xp}</span>
          <span className="text-white/50">会话 {detail.session_count} 个</span>
          <span className="text-white/50">升级进度 {detail.growth.progress}%</span>
        </div>
      )}

      {/* 已结关系 */}
      <div>
        <p className="mb-1.5 text-xs tracking-widest text-white/40">已结关系</p>
        {detail.bonds.length === 0 ? (
          <p className="text-xs text-white/35">暂无</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {detail.bonds.map((b, i) => (
              <span key={i} className="rounded-full border border-white/20 bg-white/[0.06] px-3 py-1 text-xs">
                {b.type_label} · {b.other}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* 身边人档案 */}
      <div>
        <p className="mb-1.5 text-xs tracking-widest text-white/40">身边人档案（{detail.personas.length}）</p>
        {detail.personas.length === 0 ? (
          <p className="text-xs text-white/35">还没蒸馏过任何人</p>
        ) : (
          <div className="space-y-2">
            {detail.personas.map((p) => (
              <div key={p.id} className="rounded-xl border border-white/10 bg-black/30">
                <button type="button" onClick={() => togglePersona(p)} className="w-full p-3 text-left">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{p.name}</span>
                    {p.label && (
                      <span className="rounded-full border border-white/20 px-2 py-0.5 text-[11px] text-white/70">
                        {p.label}
                      </span>
                    )}
                    {p.top_danger && (
                      <span className={`rounded-full border px-2 py-0.5 text-[10px] ${DANGER_BADGE[p.top_danger]}`}>
                        风险 {p.top_danger}
                      </span>
                    )}
                    <span className="ml-auto text-[11px] text-white/40">第 {p.distill_count} 次蒸馏</span>
                  </div>
                  <div className="mt-2 flex items-center gap-3 text-[11px] text-white/50">
                    <span className="flex flex-1 items-center gap-1.5">
                      信任 <MiniBar value={p.trust_score} cls="bg-gradient-to-r from-sky-200 to-emerald-200" /> {p.trust_score}
                    </span>
                    <span className="flex flex-1 items-center gap-1.5">
                      亲密 <MiniBar value={p.intimacy_score} cls="bg-gradient-to-r from-fuchsia-200 to-rose-200" /> {p.intimacy_score}
                    </span>
                  </div>
                  {p.summary && <p className="mt-2 line-clamp-2 text-xs text-white/45">{p.summary}</p>}
                </button>
                {openPersona === p.id && (
                  <div className="border-t border-white/10 p-3">
                    {profiles[p.id] ? (
                      <FullProfile p={profiles[p.id]} />
                    ) : (
                      <p className="text-xs text-white/40">加载中……</p>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

/** 管理台主页：注册用户搜索 + 点开查看完整资料 */
export default function Users() {
  const [users, setUsers] = useState<UserEntry[]>([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [q, setQ] = useState('')
  const [openId, setOpenId] = useState<string | null>(null)

  const load = async () => {
    setLoading(true)
    try {
      setUsers(await listUsers())
      setError('')
    } catch {
      setError('后端未启动。请双击 companion/backend/start_server.bat')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const countOf = (role: UserEntry['role']) => users.filter((u) => u.role === role).length
  const filtered = q.trim()
    ? users.filter((u) => u.username.toLowerCase().includes(q.trim().toLowerCase()))
    : users

  return (
    <div className="relative isolate flex h-screen overflow-hidden bg-[#08080b] text-white">
      <ClubBackground />
      <AppNav />
      <main className="z-10 flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div>
            <p className="text-[10px] tracking-[0.4em] text-white/35">ADMIN CONSOLE</p>
            <h1 className="mt-1 font-serif text-xl font-bold">「 用户管理 」</h1>
            <p className="mt-0.5 text-xs text-white/50">搜人 → 点进去 → 他的成长、关系、身边人档案都在这</p>
          </div>
          <Button onClick={load} variant="outline" size="sm" className="btn-club-ghost" disabled={loading}>
            <RefreshCw className={`mr-1 h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> 刷新
          </Button>
        </header>

        <ScrollArea className="flex-1 p-6">
          <div className="mx-auto max-w-3xl space-y-6">
            {/* 身份分布概览 */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-2xl border border-white/12 bg-white/[0.05] p-4 backdrop-blur-sm">
                <p className="text-xs text-white/45">总用户</p>
                <p className="mt-1 font-serif text-2xl font-bold">{users.length}</p>
              </div>
              {(['player', 'streamer', 'manager'] as const).map((role) => (
                <div key={role} className="rounded-2xl border border-white/12 bg-white/[0.05] p-4 backdrop-blur-sm">
                  <p className="text-xs text-white/45">{ROLE_STYLE[role].icon} {{ player: '玩家', streamer: '主播', manager: '管理' }[role]}</p>
                  <p className="mt-1 font-serif text-2xl font-bold">{countOf(role)}</p>
                </div>
              ))}
            </div>

            {/* 搜索 */}
            <div className="flex items-center gap-2 rounded-full border border-white/12 bg-white/[0.05] px-4 py-2.5 backdrop-blur-sm">
              <Search className="h-4 w-4 text-white/40" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="搜索用户名……"
                className="w-full bg-transparent text-sm outline-none placeholder:text-white/30"
              />
            </div>

            {error && (
              <div className="rounded-xl border border-rose-300/40 bg-rose-400/[0.08] px-4 py-3 text-sm text-rose-100/90">⚠️ {error}</div>
            )}

            {!error && filtered.length === 0 && !loading && (
              <div className="mt-16 text-center text-white/40">
                <UsersIcon className="mx-auto mb-3 h-10 w-10 opacity-50" />
                <p>{q ? `没找到叫「${q}」的用户` : '还没有用户注册'}</p>
              </div>
            )}

            <div className="space-y-2">
              {filtered.map((u) => (
                <div
                  key={u.id}
                  className="rounded-xl border border-white/10 bg-white/[0.05] backdrop-blur-sm transition-colors hover:bg-white/[0.08]"
                >
                  <button
                    type="button"
                    onClick={() => setOpenId(openId === u.id ? null : u.id)}
                    className="flex w-full items-center gap-4 px-4 py-3 text-left"
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[linear-gradient(180deg,rgba(255,255,255,0.85),rgba(190,190,200,0.65))] font-serif text-sm font-bold text-stone-800">
                      {u.username.slice(0, 1).toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{u.username}</p>
                      <p className="mt-0.5 text-xs text-white/45">
                        注册于 {fmtTime(u.created_at)} · 最后活跃 {fmtTime(u.last_active)}
                      </p>
                    </div>
                    <span className={`shrink-0 rounded-full border px-2.5 py-1 text-xs ${ROLE_STYLE[u.role].cls}`}>
                      {ROLE_STYLE[u.role].icon} {u.role_label}
                    </span>
                    <span className="w-16 shrink-0 text-right text-xs text-white/50">
                      {u.session_count} 个会话
                    </span>
                  </button>
                  {openId === u.id && <UserDetail uid={u.id} />}
                </div>
              ))}
            </div>
          </div>
        </ScrollArea>
      </main>
    </div>
  )
}
