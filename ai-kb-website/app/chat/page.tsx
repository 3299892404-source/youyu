"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ClubBackground } from "@/components/ClubBackground";
import { clearAuth, getToken, getUser, chatSessionKey, type AuthUser } from "@/lib/auth";
import chat from "@/data/chat.json";

const API_BASE = "http://127.0.0.1:8000";
const WS_BASE = "ws://127.0.0.1:8000";

interface Citation {
  id?: string;
  module: string;
  title: string;
}

interface Message {
  role: "user" | "assistant";
  content: string;
  citations?: Citation[];
  streaming?: boolean;
  safety?: boolean; // E2 危机守护卡片（专用样式渲染）
}

// mock 回复池：后端不可用时降级使用（数据存于 data/chat.json）
const MOCK_REPLIES: { content: string; citations: Citation[] }[] = chat.mockReplies;

export default function ChatPage() {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [messages, setMessages] = useState<Message[]>([
    { role: "assistant", content: chat.greeting },
  ]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [online, setOnline] = useState<boolean | null>(null); // 后端真 AI 是否在线
  const sessionRef = useRef<string | null>(null);
  const turnRef = useRef(0);
  const bottomRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const wsRef = useRef<WebSocket | null>(null);

  // 进门检查：未登录先去欢迎页选身份；已登录则探测后端在线状态
  // 会话懒创建（首次发送时才建，避免刷新刷屏空会话）
  useEffect(() => {
    const u = getUser();
    if (!u) {
      router.replace("/welcome");
      return;
    }
    setUser(u);
    let alive = true;
    ;(async () => {
      try {
        const res = await fetch(`${API_BASE}/api/health`);
        if (!res.ok) throw new Error();
        if (alive) setOnline(true);
      } catch {
        if (alive) setOnline(false);
      }
    })();
    return () => {
      alive = false;
      if (timerRef.current) clearInterval(timerRef.current);
      wsRef.current?.close();
    };
  }, [router]);

  /** 退出登录：清掉登录态与本地会话指针，回到欢迎页 */
  const handleLogout = async () => {
    const token = getToken();
    if (token) {
      try {
        await fetch(`${API_BASE}/api/auth/logout`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
        });
      } catch { /* 后端不在线也照常本地退出 */ }
    }
    clearAuth();
    router.push("/welcome");
  };

  /** 懒获取会话：优先复用 localStorage 里该用户的，失效才新建（只在首次发消息时调用） */
  const ensureSession = async (): Promise<string | null> => {
    if (sessionRef.current) return sessionRef.current;
    const token = getToken();
    const key = user ? chatSessionKey(user.id) : "youyu_chat_session";
    const saved = localStorage.getItem(key);
    if (saved) {
      try {
        const res = await fetch(`${API_BASE}/api/sessions/${saved}/messages`);
        if (res.ok) {
          sessionRef.current = saved;
          return saved;
        }
      } catch { /* 失效则新建 */ }
    }
    try {
      const res = await fetch(`${API_BASE}/api/sessions`, {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      const s = (await res.json()) as { id: string };
      sessionRef.current = s.id;
      localStorage.setItem(key, s.id);
      return s.id;
    } catch {
      setOnline(false);
      return null;
    }
  };

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  /** 真 AI：WebSocket 流式回复（与 App 同一个 DeepSeek 大脑） */
  const sendReal = (content: string, sid: string) => {
    const ws = new WebSocket(`${WS_BASE}/ws/chat/${sid}`);
    wsRef.current = ws;
    ws.onopen = () => ws.send(JSON.stringify({ content }));
    ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.safety) {
        // E2 危机守护：在用户消息与 AI 回复之间插入一张守护卡片（热线与求助资源）
        setMessages((prev) => {
          const next = [...prev];
          next.splice(next.length - 1, 0, {
            role: "assistant",
            content: msg.text,
            safety: true,
          });
          return next;
        });
      } else if (msg.delta) {
        setMessages((prev) => {
          const next = [...prev];
          const last = next[next.length - 1];
          next[next.length - 1] = { ...last, content: last.content + msg.delta };
          return next;
        });
      } else if (msg.citations) {
        setMessages((prev) => {
          const next = [...prev];
          next[next.length - 1] = { ...next[next.length - 1], citations: msg.citations };
          return next;
        });
      } else if (msg.done || msg.error) {
        if (msg.error) {
          setMessages((prev) => {
            const next = [...prev];
            next[next.length - 1] = { role: "assistant", content: `⚠️ ${msg.error}` };
            return next;
          });
        } else {
          setMessages((prev) => {
            const next = [...prev];
            next[next.length - 1] = { ...next[next.length - 1], streaming: false };
            return next;
          });
        }
        setSending(false);
        ws.close();
      }
    };
    ws.onerror = () => {
      setOnline(false);
      setSending(false);
      setMessages((prev) => {
        const next = [...prev];
        next[next.length - 1] = {
          role: "assistant",
          content: "后端连接断了……请双击「启动忧愈.bat」重新拉起服务，再跟我说话。",
        };
        return next;
      });
      ws.close();
    };
  };

  /** 降级：mock 流式打字 */
  const sendMock = (content: string) => {
    const reply = MOCK_REPLIES[turnRef.current % MOCK_REPLIES.length];
    turnRef.current += 1;
    let i = 0;
    timerRef.current = setInterval(() => {
      i += 2;
      const done = i >= reply.content.length;
      const partial = reply.content.slice(0, i);
      setMessages((prev) => {
        const next = [...prev];
        next[next.length - 1] = {
          role: "assistant",
          content: partial,
          citations: done ? reply.citations : undefined,
          streaming: !done,
        };
        return next;
      });
      if (done) {
        if (timerRef.current) clearInterval(timerRef.current);
        setSending(false);
      }
    }, 40);
  };

  const handleSend = async () => {
    const content = input.trim();
    if (!content || sending) return;
    setInput("");
    setSending(true);

    setMessages((prev) => [
      ...prev,
      { role: "user", content },
      { role: "assistant", content: "", streaming: true },
    ]);

    const sid = online ? await ensureSession() : null;
    if (sid) sendReal(content, sid);
    else sendMock(content);
  };

  return (
    <div className="dark relative isolate text-white">
      <ClubBackground />
      <section className="relative mx-auto flex h-[calc(100dvh-3.5rem)] max-w-4xl flex-col px-4">
        <div className="flex items-start justify-between gap-3 py-4">
          <div>
            <p className="text-[10px] tracking-[0.4em] text-white/35">AI COMPANION</p>
            <h1 className="mt-1 font-serif text-xl font-bold tracking-tight text-white">「 智能问答 」</h1>
            <p className="mt-1 text-xs text-white/50">
              忧愈大家庭的陪伴 Agent ·{" "}
              {online === null
                ? "正在连接后端…"
                : online
                  ? "已接入真 AI（DeepSeek + 按你的身份精选的知识库）"
                  : "后端未连接，当前为 mock 演示回复"}
            </p>
          </div>
          {user && (
            <div className="flex shrink-0 items-center gap-2 pt-1">
              <span className="rounded-full border border-white/15 bg-white/[0.07] px-3 py-1.5 text-xs text-white/75 backdrop-blur-sm">
                {user.role_label} · {user.username}
              </span>
              <button
                type="button"
                onClick={handleLogout}
                title="退出登录，切换身份"
                className="rounded-full border border-white/15 px-3 py-1.5 text-xs text-white/50 transition-colors hover:border-white/35 hover:text-white/85"
              >
                退出
              </button>
            </div>
          )}
        </div>

        {/* 对话流 */}
        <div className="flex-1 space-y-4 overflow-y-auto pb-4" role="log" aria-live="polite" aria-label="对话记录">
          {messages.map((m, i) =>
            m.safety ? (
              /* E2 危机守护卡片：暖色描边 + 热线高亮，与普通回复视觉区分 */
              <div key={i} className="flex justify-center">
                <div className="w-full max-w-[92%] rounded-2xl border border-rose-300/40 bg-rose-400/[0.10] px-5 py-4 leading-relaxed whitespace-pre-wrap text-rose-100/95 shadow-[0_0_30px_rgba(251,113,133,0.10)] backdrop-blur-sm">
                  <p className="mb-2 text-xs font-semibold tracking-widest text-rose-200/80">🫂 守护模式 · 你不是一个人</p>
                  {m.content}
                </div>
              </div>
            ) : (
            <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-3 leading-relaxed whitespace-pre-wrap ${
                  m.role === "user"
                    ? "rounded-br-sm bg-[linear-gradient(180deg,#fafafa,#d4d4d8_60%,#9a9aa2)] text-stone-900 shadow-[0_6px_20px_rgba(255,255,255,0.18)]"
                    : "rounded-bl-sm border border-white/15 bg-white/[0.06] text-white/90 backdrop-blur-sm"
                }`}
              >
                {m.content}
                {m.streaming && (
                  <span className="ml-1 inline-block h-4 w-2 animate-pulse rounded-sm bg-white/80" />
                )}
                {/* 引用卡片 */}
                {m.citations && (
                  <div className="mt-3 space-y-2 border-t border-white/15 pt-3">
                    <p className="text-xs text-white/45">📚 引用自知识库：</p>
                    {m.citations.map((c) => (
                      <div
                        key={c.id ?? c.title}
                        className="rounded-lg border border-white/10 bg-white/[0.07] px-3 py-2 text-xs text-white/75 transition-colors hover:bg-white/[0.12]"
                      >
                        <span className="font-medium text-pink-200/90">{c.module}</span>
                        <span className="mx-1.5 text-white/30">·</span>
                        {c.title}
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

        {/* 输入区 */}
        <div className="border-t border-white/10 py-4">
          {/* 多模态输入占位 */}
          <div className="mb-3 flex gap-2">
            {chat.multimodalPlaceholders.map((b) => (
              <button
                key={b.label}
                type="button"
                disabled
                title={`${b.label}（Demo 占位，后续开放）`}
                className="cursor-not-allowed rounded-full border border-dashed border-white/20 px-3 py-1.5 text-xs text-white/40"
              >
                {b.text}
              </button>
            ))}
          </div>
          <div className="flex items-end gap-2">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              placeholder="问点什么吧…（Enter 发送，Shift+Enter 换行）"
              aria-label="消息输入框"
              rows={2}
              disabled={sending}
              className="max-h-40 min-h-[52px] flex-1 resize-none rounded-xl border border-white/20 bg-white/[0.06] px-3 py-2.5 text-sm text-white placeholder-white/35 outline-none backdrop-blur-sm focus-visible:border-white/45 disabled:opacity-60"
            />
            <button
              type="button"
              onClick={handleSend}
              disabled={sending || !input.trim()}
              className="btn-club-primary h-[52px] shrink-0 rounded-full px-6 text-sm font-semibold disabled:opacity-40"
            >
              发送
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
