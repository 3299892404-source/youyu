"use client";

import { useEffect } from "react";

/** 注册 PWA Service Worker（仅生产环境，避免 dev 下缓存干扰热更新） */
export function ServiceWorkerRegistrar() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {
      /* 注册失败不影响主流程 */
    });
  }, []);
  return null;
}
