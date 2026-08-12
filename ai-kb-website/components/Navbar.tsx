"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { siteNav } from "@/lib/site-config";
import { cn } from "@/lib/utils";
import { ThemeToggle } from "@/components/ThemeToggle";

export function Navbar() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  // 用户端导航：标记 audience=admin 的条目（知识库管理/成长中心）只保留路由、不在导航露出，
  // 普通用户只见「首页 + 智能问答」，复杂页面藏到操作端
  const visibleNav = siteNav.filter((item) => item.audience !== "admin");

  return (
    <header className="sticky top-0 z-50 border-b border-border bg-background/80 backdrop-blur">
      <nav className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
        <Link href="/" className="flex items-center gap-2 text-base font-bold tracking-tight">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="忧愈 Logo" className="h-7 w-7 rounded-full object-cover ring-1 ring-border" />
          忧愈
          <span className="hidden text-xs font-normal text-muted-foreground sm:inline">· 治愈忧虑</span>
        </Link>

        {/* 桌面导航 */}
        <div className="hidden items-center gap-1 sm:flex">
          {visibleNav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={pathname === item.href ? "page" : undefined}
              className={cn(
                "rounded-lg px-3 py-1.5 text-sm transition-colors hover:bg-muted",
                pathname === item.href
                  ? "font-medium text-primary"
                  : "text-muted-foreground",
              )}
            >
              {item.label}
            </Link>
          ))}
          <ThemeToggle />
        </div>

        {/* 移动端：菜单按钮 + 主题切换 */}
        <div className="flex items-center gap-2 sm:hidden">
          <ThemeToggle />
          <button
            type="button"
            aria-label={open ? "关闭菜单" : "打开菜单"}
            aria-expanded={open}
            onClick={() => setOpen(!open)}
            className="rounded-lg border border-border bg-card px-2.5 py-1.5 text-sm"
          >
            {open ? "✕" : "☰"}
          </button>
        </div>
      </nav>

      {/* 移动端菜单 */}
      {open && (
        <div className="border-t border-border px-4 py-2 sm:hidden">
          {visibleNav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setOpen(false)}
              aria-current={pathname === item.href ? "page" : undefined}
              className={cn(
                "block rounded-lg px-3 py-2 text-sm transition-colors hover:bg-muted",
                pathname === item.href
                  ? "font-medium text-primary"
                  : "text-muted-foreground",
              )}
            >
              {item.label}
            </Link>
          ))}
        </div>
      )}
    </header>
  );
}
