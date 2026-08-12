import { useCallback, useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Flame, Search, Trash2, FlameKindling, BookPlus } from 'lucide-react'
import AppNav from '@/components/AppNav'
import { ClubBackground } from '@/components/ClubBackground'
import {
  type KnowledgeEntry,
  type KnowledgeStats,
  listKnowledge,
  createKnowledge,
  deleteKnowledge,
  getKnowledgeTags,
  getKnowledgeStats,
  getRelated,
} from '@/lib/api'

const MODULES = [
  '心理学与情绪管理',
  '主播成长体系',
  '团队与管理',
  '识人识事与防骗',
  '个人成长与认知升级',
  '焦虑产物池',
]

// 面向人群：决定用户端哪种身份能看到这条知识
const AUDIENCES = [
  { key: 'all', label: '🌐 所有人' },
  { key: 'player', label: '🎮 玩家' },
  { key: 'streamer', label: '🎤 主播' },
  { key: 'manager', label: '🛡️ 管理' },
] as const

const audienceLabel = (key: string) => AUDIENCES.find((a) => a.key === key)?.label ?? key

export default function Knowledge() {
  const [entries, setEntries] = useState<KnowledgeEntry[]>([])
  const [stats, setStats] = useState<KnowledgeStats | null>(null)
  const [tags, setTags] = useState<string[]>([])
  const [module, setModule] = useState<string | null>(null)
  const [tag, setTag] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const [fuel, setFuel] = useState('')
  const [fuelAudience, setFuelAudience] = useState<string>('all')
  const [audienceFilter, setAudienceFilter] = useState<string | null>(null) // 列表按面向人群过滤
  const [justAdded, setJustAdded] = useState(false)
  // 通用新建条目表单（完整录入：任意模块 + 标题 + 标签 + 面向人群）
  const [formOpen, setFormOpen] = useState(false)
  const [formModule, setFormModule] = useState(MODULES[0])
  const [formTitle, setFormTitle] = useState('')
  const [formContent, setFormContent] = useState('')
  const [formTags, setFormTags] = useState('')
  const [formAudience, setFormAudience] = useState<string>('all')
  const [error, setError] = useState('')
  const [relatedFor, setRelatedFor] = useState<string | null>(null)
  const [relatedItems, setRelatedItems] = useState<KnowledgeEntry[]>([])

  const refresh = useCallback(async () => {
    try {
      const [list, s, t] = await Promise.all([
        listKnowledge({ module: module ?? undefined, tag: tag ?? undefined, q: q || undefined }),
        getKnowledgeStats(),
        getKnowledgeTags(),
      ])
      setEntries(list)
      setStats(s)
      setTags(t)
      setError('')
    } catch {
      setError('后端未启动。请双击 companion/backend/start_server.bat')
    }
  }, [module, tag, q])

  useEffect(() => {
    const timer = setTimeout(refresh, q ? 300 : 0) // 搜索防抖
    return () => clearTimeout(timer)
  }, [refresh, q])

  // 焦虑产物池 · 一键快速录入（audience 决定哪种身份的用户能看到）
  const handleFuel = async () => {
    const content = fuel.trim()
    if (!content) return
    await createKnowledge({ module: '焦虑产物池', content, audience: fuelAudience })
    setFuel('')
    setJustAdded(true)
    setTimeout(() => setJustAdded(false), 3000)
    refresh()
  }

  const handleDelete = async (id: string) => {
    await deleteKnowledge(id)
    refresh()
  }

  // 通用新建条目：任意模块 + 标题 + 逗号分隔标签 + 面向人群
  const handleCreate = async () => {
    const content = formContent.trim()
    if (!content) return
    await createKnowledge({
      module: formModule,
      title: formTitle.trim(),
      content,
      tags: formTags.split(/[,，]/).map((t) => t.trim()).filter(Boolean),
      audience: formAudience,
    })
    setFormTitle('')
    setFormContent('')
    setFormTags('')
    setFormOpen(false)
    refresh()
  }

  // C3 关联推荐：展开/收起某条目的相关条目
  const handleRelated = async (id: string) => {
    if (relatedFor === id) {
      setRelatedFor(null)
      setRelatedItems([])
      return
    }
    setRelatedFor(id)
    setRelatedItems(await getRelated(id))
  }

  const progressPct = stats && stats.level_target > 0 ? Math.round((stats.level_progress / stats.level_target) * 100) : 0

  // 面向人群过滤（客户端筛选；空条目兜底按 all 处理）
  const visibleEntries = audienceFilter
    ? entries.filter((e) => (e.audience ?? 'all') === audienceFilter)
    : entries

  return (
    <div className="relative isolate flex h-screen overflow-hidden bg-[#08080b] text-white">
      <ClubBackground />
      <AppNav />
      <main className="z-10 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-3xl px-6 py-8">
          <p className="text-[10px] tracking-[0.4em] text-white/35">KNOWLEDGE BASE</p>
          <h1 className="mt-1 font-serif text-2xl font-bold text-white">「 知识库 」</h1>
          <p className="mt-1 text-sm text-white/50">每一次记录，都是在喂养一个越来越懂你的东西</p>

          {error && <p className="mt-4 rounded-lg border border-rose-300/30 bg-rose-300/10 px-4 py-3 text-sm text-rose-200">{error}</p>}

          {/* 焦虑产物池 · 快速录入 */}
          <div className="club-tape mt-8 rounded-2xl border border-pink-200/25 bg-pink-200/[0.06] p-5 backdrop-blur-sm">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 font-semibold text-pink-100">
                <Flame className="h-4 w-4" /> 焦虑产物池
              </h2>
              <span className="text-xs text-pink-200/70">{stats?.per_module['焦虑产物池'] ?? 0} 份燃料</span>
            </div>
            <p className="mt-1 text-xs text-white/50">脑子停不下来的时候，把念头倒在这里。不评判、不整理，先写下来。</p>
            <div className="mt-3 flex items-end gap-2">
              <Textarea
                value={fuel}
                onChange={(e) => setFuel(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault()
                    handleFuel()
                  }
                }}
                placeholder="现在脑子里在转什么？写下来…（Enter 投入）"
                className="min-h-[48px] resize-none rounded-xl border-white/20 bg-white/[0.06] text-white placeholder-white/35 focus-visible:border-pink-200/50 focus-visible:ring-0"
                rows={2}
              />
              <Button onClick={handleFuel} disabled={!fuel.trim()} className="btn-club-primary h-12 shrink-0 rounded-full font-semibold">
                <FlameKindling className="mr-1 h-4 w-4" /> 投入
              </Button>
            </div>
            {/* 面向人群：这条知识给谁看（用户端按身份过滤） */}
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-white/40">给谁看：</span>
              {AUDIENCES.map((a) => (
                <button
                  key={a.key}
                  onClick={() => setFuelAudience(a.key)}
                  aria-pressed={fuelAudience === a.key}
                  className={`rounded-full border px-2.5 py-1 text-xs transition-all ${
                    fuelAudience === a.key
                      ? 'border-pink-200/60 bg-pink-200/15 text-pink-100'
                      : 'border-white/15 text-white/50 hover:border-white/35 hover:text-white/80'
                  }`}
                >
                  {a.label}
                </button>
              ))}
            </div>
            {justAdded && (
              <p className="mt-2 text-xs font-medium text-pink-100">🔥 +1 燃料！这个念头已经被接住了，它不会再白白消耗你。</p>
            )}
          </div>

          {/* 通用新建条目（完整录入：任意模块 + 标题 + 标签 + 面向人群） */}
          <div className="mt-4 rounded-2xl border border-white/15 bg-white/[0.05] backdrop-blur-sm">
            <button
              onClick={() => setFormOpen(!formOpen)}
              aria-expanded={formOpen}
              className="flex w-full items-center justify-between px-5 py-4 text-left"
            >
              <span className="flex items-center gap-2 font-semibold text-white/85">
                <BookPlus className="h-4 w-4" /> 新建条目
                <span className="text-xs font-normal text-white/40">往任意模块录入干货，三套知识库从这里灌</span>
              </span>
              <span className="text-white/40">{formOpen ? '▲' : '▼'}</span>
            </button>
            {formOpen && (
              <div className="space-y-3 border-t border-white/10 px-5 py-4">
                {/* 模块选择 */}
                <div className="flex flex-wrap gap-1.5">
                  {MODULES.map((m) => (
                    <button
                      key={m}
                      onClick={() => setFormModule(m)}
                      aria-pressed={formModule === m}
                      className={`rounded-full border px-2.5 py-1 text-xs transition-all ${
                        formModule === m
                          ? 'border-white/50 bg-white/[0.14] text-white'
                          : 'border-white/15 text-white/50 hover:border-white/35 hover:text-white/80'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
                <Input
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="标题（留空自动取内容前 20 字）"
                  className="rounded-xl border-white/20 bg-white/[0.06] text-white placeholder-white/35 focus-visible:border-white/45 focus-visible:ring-0"
                />
                <Textarea
                  value={formContent}
                  onChange={(e) => setFormContent(e.target.value)}
                  placeholder="干货内容写在这里…"
                  rows={4}
                  className="resize-none rounded-xl border-white/20 bg-white/[0.06] text-white placeholder-white/35 focus-visible:border-white/45 focus-visible:ring-0"
                />
                <Input
                  value={formTags}
                  onChange={(e) => setFormTags(e.target.value)}
                  placeholder="标签，逗号分隔（如：开播, 心态, 新手）"
                  className="rounded-xl border-white/20 bg-white/[0.06] text-white placeholder-white/35 focus-visible:border-white/45 focus-visible:ring-0"
                />
                {/* 面向人群 */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs text-white/40">给谁看：</span>
                  {AUDIENCES.map((a) => (
                    <button
                      key={a.key}
                      onClick={() => setFormAudience(a.key)}
                      aria-pressed={formAudience === a.key}
                      className={`rounded-full border px-2.5 py-1 text-xs transition-all ${
                        formAudience === a.key
                          ? 'border-pink-200/60 bg-pink-200/15 text-pink-100'
                          : 'border-white/15 text-white/50 hover:border-white/35 hover:text-white/80'
                      }`}
                    >
                      {a.label}
                    </button>
                  ))}
                </div>
                <Button onClick={handleCreate} disabled={!formContent.trim()} className="btn-club-primary w-full rounded-full font-semibold">
                  录入知识库
                </Button>
              </div>
            )}
          </div>

          {/* 成长面板 */}
          {stats && (
            <div className="mt-6 rounded-2xl border border-white/15 bg-white/[0.05] p-5 backdrop-blur-sm">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-white/40 bg-[linear-gradient(135deg,rgba(255,255,255,0.35),rgba(255,255,255,0.1))] font-bold text-white shadow-[0_0_20px_rgba(255,255,255,0.18)]">
                    Lv.{stats.level}
                  </div>
                  <div>
                    <p className="font-semibold text-white">知识库建造者</p>
                    <p className="text-xs text-white/50">
                      共 {stats.total} 条 · 连续记录 {stats.streak_days} 天
                    </p>
                  </div>
                </div>
                <span className="text-chrome font-serif text-xl font-bold">{progressPct}%</span>
              </div>
              <div
                className="mt-3 h-2 overflow-hidden rounded-full bg-white/10"
                role="progressbar"
                aria-valuenow={progressPct}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div className="h-full rounded-full bg-[linear-gradient(90deg,#fafafa,#d4d4d8_60%,#f9a8d4)] shadow-[0_0_12px_rgba(255,255,255,0.5)] transition-all" style={{ width: `${progressPct}%` }} />
              </div>
              <p className="mt-1.5 text-xs text-white/40">
                距 Lv.{stats.level + 1} 还需 {stats.level_target - stats.level_progress} 条
              </p>
            </div>
          )}

          {/* 模块筛选 */}
          <div className="mt-6 flex flex-wrap gap-2">
            {MODULES.map((m) => (
              <button
                key={m}
                onClick={() => setModule(module === m ? null : m)}
                aria-pressed={module === m}
                className={`rounded-full border px-3 py-1.5 text-xs transition-all ${
                  module === m
                    ? 'border-white/50 bg-white/[0.14] text-white shadow-[0_0_18px_rgba(255,255,255,0.15)]'
                    : 'border-white/15 bg-white/[0.05] text-white/55 hover:border-white/30 hover:text-white/85'
                }`}
              >
                {m} {stats ? `(${stats.per_module[m] ?? 0})` : ''}
              </button>
            ))}
          </div>

          {/* 面向人群筛选 */}
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-white/40">面向：</span>
            <button
              onClick={() => setAudienceFilter(null)}
              aria-pressed={audienceFilter === null}
              className={`rounded-full border px-2.5 py-1 text-xs transition-all ${
                audienceFilter === null
                  ? 'border-white/50 bg-white/[0.14] text-white'
                  : 'border-white/15 text-white/50 hover:border-white/35 hover:text-white/80'
              }`}
            >
              全部
            </button>
            {AUDIENCES.map((a) => (
              <button
                key={a.key}
                onClick={() => setAudienceFilter(audienceFilter === a.key ? null : a.key)}
                aria-pressed={audienceFilter === a.key}
                className={`rounded-full border px-2.5 py-1 text-xs transition-all ${
                  audienceFilter === a.key
                    ? 'border-white/50 bg-white/[0.14] text-white'
                    : 'border-white/15 text-white/50 hover:border-white/35 hover:text-white/80'
                }`}
              >
                {a.label}
              </button>
            ))}
          </div>

          {/* 搜索 + 标签 */}
          <div className="mt-4 flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40" />
              <Input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="全文检索：标题、内容、标签…"
                className="rounded-xl border-white/20 bg-white/[0.06] pl-9 text-white placeholder-white/35 focus-visible:border-white/45 focus-visible:ring-0"
              />
            </div>
          </div>
          {tags.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-white/45">标签：</span>
              {tags.map((t) => (
                <button
                  key={t}
                  onClick={() => setTag(tag === t ? null : t)}
                  aria-pressed={tag === t}
                  className={`rounded-full border px-2.5 py-1 text-xs transition-all ${
                    tag === t
                      ? 'border-pink-200/60 bg-pink-200/15 text-pink-100'
                      : 'border-white/15 text-white/50 hover:border-white/35 hover:text-white/80'
                  }`}
                >
                  #{t}
                </button>
              ))}
            </div>
          )}

          {/* 条目列表 */}
          <ScrollArea className="mt-6">
            <div className="space-y-3 pb-10">
              {visibleEntries.length === 0 && !error && (
                <p className="py-12 text-center text-sm text-white/45">
                  {q || module || tag || audienceFilter ? '没有符合条件的条目' : '知识库还是空的，从上面的焦虑产物池开始第一条吧'}
                </p>
              )}
              {visibleEntries.map((e) => (
                <div key={e.id} className="group rounded-xl border border-white/12 bg-white/[0.05] p-4 backdrop-blur-sm transition-all hover:border-white/25 hover:bg-white/[0.08]">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <span className={`text-xs font-medium ${e.module === '焦虑产物池' ? 'text-pink-200/90' : 'text-white/70'}`}>
                        {e.module}
                      </span>
                      <span className="rounded-full border border-white/15 bg-white/[0.07] px-2 py-0.5 text-[11px] text-white/55" title="用户端只有对应身份能看到这条">
                        {audienceLabel(e.audience ?? 'all')}
                      </span>
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-white/40">
                        {new Date(e.created_at * 1000).toLocaleDateString('zh-CN')}
                      </span>
                      <button
                        onClick={() => handleDelete(e.id)}
                        className="opacity-0 transition-opacity hover:!opacity-100 group-hover:opacity-50"
                        title="删除条目"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <h3 className="mt-1.5 font-serif font-semibold text-white">{e.title}</h3>
                  <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-white/60">{e.content}</p>
                  {e.tags.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {e.tags.map((t) => (
                        <span key={t} className="rounded-full border border-white/10 bg-white/[0.07] px-2 py-0.5 text-xs text-white/50">#{t}</span>
                      ))}
                    </div>
                  )}
                  <div className="mt-2">
                    <button
                      onClick={() => handleRelated(e.id)}
                      className="text-xs text-white/55 hover:text-white/90"
                    >
                      {relatedFor === e.id ? '收起相关 ▲' : '✨ 相关条目 ▼'}
                    </button>
                    {relatedFor === e.id && (
                      <div className="mt-2 space-y-1.5">
                        {relatedItems.length === 0 && (
                          <p className="text-xs text-white/40">暂无相似条目，多写几条就有了</p>
                        )}
                        {relatedItems.map((r) => (
                          <button
                            key={r.id}
                            onClick={() => { setModule(null); setTag(null); setQ(r.title.slice(0, 10)) }}
                            className="block w-full rounded-lg border border-white/10 bg-white/[0.07] px-3 py-1.5 text-left text-xs transition-colors hover:bg-white/[0.12]"
                            title="点击检索此条目"
                          >
                            <span className="font-medium text-pink-200/90">{r.module}</span>
                            <span className="mx-1.5 text-white/30">·</span>
                            <span className="text-white/75">{r.title}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </ScrollArea>
        </div>
      </main>
    </div>
  )
}
