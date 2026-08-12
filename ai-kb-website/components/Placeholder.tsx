import { cn } from "@/lib/utils";

type Props = {
  kind?: "image" | "icon" | "logo";
  label: string; // 用途描述，如 "Hero 头像" / "心理学模块"
  className?: string; // 尺寸/圆角等
  ratio?: string; // 如 "16/9"，用 inline style aspect-ratio
  tone?: "neon" | "chrome"; // icon 配色：neon 绿蓝渐变 / chrome 银白玻璃（俱乐部风）
};

export function Placeholder({ kind = "image", label, className, ratio, tone = "neon" }: Props) {
  const prefix = kind === "image" ? "IMG" : kind === "icon" ? "ICON" : "LOGO";
  // 图标占位配色
  const iconStyle =
    kind !== "icon"
      ? undefined
      : tone === "chrome"
        ? {
            background: "linear-gradient(135deg, rgba(255,255,255,0.32), rgba(255,255,255,0.08))",
            color: "#ffffff",
            border: "1px solid rgba(255,255,255,0.4)",
            boxShadow: "0 4px 14px rgba(255,255,255,0.12), inset 0 1px 0 rgba(255,255,255,0.45)",
            backdropFilter: "blur(4px)",
          }
        : {
            background: "linear-gradient(135deg, #00E676 0%, #2979FF 100%)",
            color: "#FFFFFF",
            boxShadow: "0 4px 14px rgba(0, 230, 118, 0.4)",
          };
  return (
    <div
      role="img"
      aria-label={label}
      style={ratio ? { aspectRatio: ratio, ...iconStyle } : iconStyle}
      className={cn(
        "flex items-center justify-center rounded-lg",
        kind === "icon"
          ? "text-white"
          : "border border-dashed border-border bg-muted text-muted-foreground",
        className,
      )}
    >
      <span className="text-xs font-medium tracking-wide select-none">
        [{prefix}: {label}]
      </span>
    </div>
  );
}
