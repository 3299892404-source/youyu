"use client";

// 登录态管理：token + 用户信息存 localStorage（本地优先，刷新不掉线）

const TOKEN_KEY = "youyu_token";
const USER_KEY = "youyu_user";

export interface AuthUser {
  id: string;
  username: string;
  role: "player" | "streamer" | "manager";
  role_label: string;
}

export const ROLES: { key: AuthUser["role"]; label: string; icon: string; desc: string }[] = [
  { key: "player", label: "玩家", icon: "🎮", desc: "直播间的大哥大姐 · 看懂直播生态、理性消费、情感解惑" },
  { key: "streamer", label: "主播", icon: "🎤", desc: "开直播的你 · 开播入门、留人涨粉、心态与变现" },
  { key: "manager", label: "管理", icon: "🛡️", desc: "带主播的你 · 招募带教、数据复盘、团队激励" },
];

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY);
}

export function getUser(): AuthUser | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as AuthUser) : null;
  } catch {
    return null;
  }
}

export function setAuth(token: string, user: AuthUser) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearAuth() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

/** 每个用户独立的聊天会话 key（数据隔离在前端的体现） */
export function chatSessionKey(uid: string): string {
  return `youyu_chat_session_${uid}`;
}
