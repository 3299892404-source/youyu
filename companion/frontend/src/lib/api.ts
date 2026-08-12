/** 后端 API 与 WebSocket 封装 */

const API_BASE = 'http://127.0.0.1:8000'
const WS_BASE = 'ws://127.0.0.1:8000'

export interface Session {
  id: string
  title: string
  created_at: number
  updated_at?: number
}

export interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
  created_at?: number
}

export async function listSessions(): Promise<Session[]> {
  const res = await fetch(`${API_BASE}/api/sessions`)
  return res.json()
}

export async function createSession(): Promise<Session> {
  const res = await fetch(`${API_BASE}/api/sessions`, { method: 'POST' })
  return res.json()
}

export async function deleteSession(id: string): Promise<void> {
  await fetch(`${API_BASE}/api/sessions/${id}`, { method: 'DELETE' })
}

export async function getMessages(sessionId: string): Promise<ChatMessage[]> {
  const res = await fetch(`${API_BASE}/api/sessions/${sessionId}/messages`)
  return res.json()
}

export interface StreamHandlers {
  onDelta: (delta: string) => void
  onDone: () => void
  onError: (err: string) => void
  onCitations?: (citations: Citation[]) => void
  onState?: (state: CompanionState) => void
  onSafety?: (text: string) => void // E2 危机守护卡片
}

/** D2-2 情感状态 */
export interface CompanionState {
  mood: number
  affinity: number
  mood_label: string
  mood_emoji: string
}

export async function getCompanionState(): Promise<CompanionState> {
  const res = await fetch(`${API_BASE}/api/companion/state`)
  return res.json()
}

export interface Citation {
  id: string
  title: string
  module: string
}

/* ==================== 主动陪伴（D3） ==================== */

export interface Nudge {
  type: 'welcome_back' | 'late_night' | 'long_session'
  emoji: string
  text: string
}

export async function getNudges(): Promise<Nudge[]> {
  const res = await fetch(`${API_BASE}/api/proactive/nudges`)
  return res.json()
}

/** 发送一条消息并通过 WebSocket 接收流式回复 */
export function streamChat(sessionId: string, content: string, handlers: StreamHandlers): () => void {
  const ws = new WebSocket(`${WS_BASE}/ws/chat/${sessionId}`)
  ws.onopen = () => ws.send(JSON.stringify({ content }))
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data)
    if (msg.delta) handlers.onDelta(msg.delta)
    else if (msg.safety) handlers.onSafety?.(msg.text)
    else if (msg.citations) handlers.onCitations?.(msg.citations)
    else if (msg.done) { if (msg.state) handlers.onState?.(msg.state); handlers.onDone(); ws.close() }
    else if (msg.error) { handlers.onError(msg.error); ws.close() }
  }
  ws.onerror = () => handlers.onError('连接后端失败，请确认后端已启动（端口 8000）')
  return () => ws.close()
}

export async function getRelated(kid: string): Promise<KnowledgeEntry[]> {
  const res = await fetch(`${API_BASE}/api/knowledge/${kid}/related`)
  return res.json()
}

/* ==================== 知识库 ==================== */

export interface KnowledgeEntry {
  id: string
  module: string
  title: string
  content: string
  tags: string[]
  audience: string // all=所有人，player/streamer/manager=仅对应身份可见
  created_at: number
}

export interface KnowledgeStats {
  total: number
  per_module: Record<string, number>
  streak_days: number
  level: number
  level_progress: number
  level_target: number
  next_level_total: number
}

export async function listKnowledge(params?: { module?: string; tag?: string; q?: string }): Promise<KnowledgeEntry[]> {
  const sp = new URLSearchParams()
  if (params?.module) sp.set('module', params.module)
  if (params?.tag) sp.set('tag', params.tag)
  if (params?.q) sp.set('q', params.q)
  const res = await fetch(`${API_BASE}/api/knowledge?${sp}`)
  return res.json()
}

export async function createKnowledge(data: { module: string; content: string; title?: string; tags?: string[]; audience?: string }): Promise<KnowledgeEntry> {
  const res = await fetch(`${API_BASE}/api/knowledge`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  })
  return res.json()
}

export async function deleteKnowledge(id: string): Promise<void> {
  await fetch(`${API_BASE}/api/knowledge/${id}`, { method: 'DELETE' })
}

export async function getKnowledgeTags(): Promise<string[]> {
  const res = await fetch(`${API_BASE}/api/knowledge/tags`)
  return res.json()
}

export async function getKnowledgeStats(): Promise<KnowledgeStats> {
  const res = await fetch(`${API_BASE}/api/knowledge/stats`)
  return res.json()
}

/* ==================== 用户管理（操作端） ==================== */

export interface UserEntry {
  id: string
  username: string
  role: 'player' | 'streamer' | 'manager'
  role_label: string
  session_count: number
  created_at: number
  last_active: number
}

export async function listUsers(): Promise<UserEntry[]> {
  const res = await fetch(`${API_BASE}/api/users`)
  return res.json()
}

/* ---- 管理台：用户详情（成长/身边人/关系） ---- */

export interface PersonaSummary {
  id: string
  name: string
  label: string
  summary: string
  trust_score: number
  intimacy_score: number
  distill_count: number
  top_danger: string | null
}

export interface AdminUserDetail {
  user: { id: string; username: string; role: string; role_label: string; created_at: number; last_active: number }
  session_count: number
  growth: { xp: number; level: number; title: string; progress: number } | null
  personas: PersonaSummary[]
  bonds: { type_label: string; other: string }[]
  error?: string
}

export async function adminUserDetail(uid: string): Promise<AdminUserDetail> {
  const res = await fetch(`${API_BASE}/api/admin/users/${uid}`)
  return res.json()
}

export interface PersonaFullProfile {
  profile: Record<string, unknown> & {
    dark_side?: { trait: string; danger?: string }[]
  }
  error?: string
}

export async function adminPersonaDetail(uid: string, pid: string): Promise<PersonaFullProfile> {
  const res = await fetch(`${API_BASE}/api/admin/users/${uid}/personas/${pid}`)
  return res.json()
}

/* ==================== 三层记忆（D2-1） ==================== */

export interface MemoryEntry {
  id: string
  fact: string
  source: string
  created_at: number
}

export interface SummaryEntry {
  session_id: string
  summary: string
  msg_count: number
  updated_at: number
  title: string
}

export async function listMemories(): Promise<MemoryEntry[]> {
  const res = await fetch(`${API_BASE}/api/memories`)
  return res.json()
}

export async function deleteMemory(id: string): Promise<void> {
  await fetch(`${API_BASE}/api/memories/${id}`, { method: 'DELETE' })
}

export async function listSummaries(): Promise<SummaryEntry[]> {
  const res = await fetch(`${API_BASE}/api/summaries`)
  return res.json()
}
