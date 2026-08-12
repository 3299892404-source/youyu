import { Placeholder } from "@/components/Placeholder";
import { siteMeta, siteNav } from "@/lib/site-config";
import Link from "next/link";

export function Footer() {
  return (
    <footer className="border-t border-border bg-muted/50">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-8 sm:flex-row sm:items-start sm:justify-between">
        <div className="max-w-sm">
          <p className="text-sm font-bold">个人 AI 知识库</p>
          <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
            {siteMeta.description}
          </p>
        </div>
        <nav aria-label="页脚导航" className="flex flex-col gap-1.5">
          {siteNav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="text-xs text-muted-foreground transition-colors hover:text-foreground"
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="flex gap-2">
          <Placeholder kind="icon" label="社交-微信" className="h-9 w-9" />
          <Placeholder kind="icon" label="社交-B站" className="h-9 w-9" />
          <Placeholder kind="icon" label="社交-抖音" className="h-9 w-9" />
        </div>
      </div>
      <div className="border-t border-border py-4 text-center text-xs text-muted-foreground">
        Demo 原型 · 内容均为占位，后期替换真实素材
      </div>
    </footer>
  );
}
