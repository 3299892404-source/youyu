# 交接文档 · 个人 AI 知识库网站 Demo 原型

> 本文档供接手代码编写的 agent 使用。涵盖：目标、技术栈、当前进度、完整任务计划、PRD 页面结构、设计规范、占位符约定、运行方式、接手须知。  
> 生成时间：2026-08-10  
> PRD 来源：`D:\AI知识库搭建需求表(2).docx`（与 v4 内容一致，同为 v1.0；**本机文件，转移项目时建议一并拷到新设备**）  
> ⚠️ **跨设备交接**：本项目将在**另一台设备**上由另一个 AI 接手编写。本机（Windows + managed node）的**绝对路径在本机之外均不存在**，请勿照抄；运行方式见 §8，按通用流程在新设备上跑。

---

## 0. 最新状态（2026-08-12 · 本节优先于下文一切旧描述）

**项目已从"纯前端 Demo"进化为"双站多用户系统"，下文 §1/§3/§4 中的 Demo 定位、mock 方案、M1–M4 计划均为历史记录，以本节为准。**

### 双站定位

| 站点 | 目录 | 端口 | 定位 |
|---|---|---|---|
| 用户端 | `ai-kb-website/`（本仓库） | :3000 | 面向来访者：选身份 → 注册登录 → AI 按身份答疑 |
| 操作端 | `../companion/`（仓库 warmisle） | :3002 前端 + :8000 后端 | 站主管理台：用户管理 / 知识库管理 / 记忆 / 私人聊天 |

### 已落地的核心能力（均已端到端实测）

- **多用户系统**：`POST /api/auth/register|login`、`/api/auth/me`、Bearer token；users/tokens 表（SQLite，`companion/backend/app/storage/db.py`）
- **三种身份**：player（玩家·直播间大哥大姐）/ streamer（主播）/ manager（管理），身份在注册时选定
- **数据隔离**：sessions/memories 均带 user_id，登录用户只见自己的数据
- **知识库按身份过滤**：knowledge 表新增 audience 列（all/player/streamer/manager），RAG 检索（`rag/retriever.py`）按会话身份只取「all + 该身份」条目
- **用户端流程**：`/welcome` 身份选择+注册登录 → `/chat`（未登录自动跳回 /welcome）；登录态存 localStorage（`lib/auth.ts`）
- **E2 危机守护**：后端 `safety.py` 检测危机信号 → WS 推 `{safety:true,text}` 帧（12356 热线等资源）+ AI 切守护语气；两端前端均渲染专用卡片
- **导航简化**：知识库管理/成长中心在 site.json 标 `audience:"admin"`，用户端导航只露出首页+智能问答（路由仍保留）
- **操作端**：已移除 Live2D 形象；新增用户管理页（/users）；知识库页支持通用新建条目表单（任意模块+标题+标签+面向人群）

### 待办

- 首页（个人风"忧愈电台"）中残留的知识库入口如何处理——待站主拍板
- 三套身份知识库的干货内容填充（操作端"新建条目"表单录入，来源为 Obsidian 整理稿）

---

## 1. 项目目标

搭建一个**严格符合 PRD** 的个人 AI 知识库「对外服务网站」Demo 原型。

- PRD 最终形态：可对外服务的智能 Agent + 网站
- 本 Demo 范围：**纯前端原型**，不接真实 RAG 后端；智能问答用 mock 流式回复
- 所有图片/图标统一用**占位符**，不引入真实素材，后期用户上传替换
- 视觉风格参考：抖音视频「小羊同学 · VibeCoding大赏 · codex 作品集网站」的现代作品集美学（极简、卡片式、渐变点缀、双主题）

### PRD 推导出的 4 个核心页面（严格来自文档，勿额外发明页面）

| # | 页面    | 路由           | PRD 依据                    |
| - | ----- | ------------ | ------------------------- |
| 1 | 首页    | `/`          | 一·项目概述 + 二·四重目标 + 六·写在最后  |
| 2 | 智能问答  | `/chat`      | 四·对外输出「网站 + Agent，自然语言交互」 |
| 3 | 知识库浏览 | `/knowledge` | 三·6 大知识模块须有分类浏览           |
| 4 | 成长中心  | `/growth`    | 四·游戏化（进度条/等级/成就）+ 三·焦虑产物池 |

### 6 大知识模块（首页/知识库页须体现）

心理学与情绪管理 / 主播成长体系 / 团队与管理 / 识人识事与防骗 / 个人成长与认知升级 / 焦虑产物池

### 四重目标（首页导览卡片）

个人疗愈与成长引擎 / 粉丝陪伴与公益服务 / 企业级 SOP 与组织智慧 / 知识付费与个人 IP

---

## 2. 技术栈（已确认，勿改）

- **Next.js 16.3.0**（App Router）+ **React 19.2.8** + **TypeScript 5**
- **Tailwind CSS v4**（`@import "tailwindcss"` + `@theme inline`，class 暗色模式）
- 字体：**系统字体栈**（已移除 Geist/next/font/google，避免 build 时联网取字体导致失败）
- 暗色：`.dark` 类切换 + 内联防闪脚本 + localStorage
- 包管理：npm（目标设备需 **Node.js 22 LTS+**；本机用的 managed node 路径不在新设备上，用通用 `node`/`npm` 即可）
- 不引入 UI 库（shadcn 等），自写轻量组件，保持零额外依赖

---

## 3. 当前进度（M1 半完成 · 构建暂不可用）

项目目录（本机）：`D:\ChatCut\projects\ai-kb-website`  
> 新设备上路径会不同 —— 以解压后的实际目录为准，下文命令均用相对/通用写法，不依赖本机绝对路径。

### 已落地文件

| 文件                | 状态                | 说明                                                                                               |
| ----------------- | ----------------- | ------------------------------------------------------------------------------------------------ |
| `app/globals.css` | ✅ 已写              | 设计 token + class 暗色 + @theme 映射 + base 样式                                                        |
| `app/layout.tsx`  | ⚠️ 已写但**引用了缺失模块** | import 了 `@/components/Navbar`、`@/components/Footer`、`@/lib/site-config`（均未创建）→ **当前 build 会失败** |
| `app/page.tsx`    | ✅ 已写              | M1 临时首页占位（含 Placeholder 引用，待 M2 替换）                                                              |
| `lib/utils.ts`    | ✅ 已写              | `cn()` className 合并工具                                                                            |
| `package.json`    | ✅                 | name=ai-kb-website，deps: next16.3/react19.2/tailwind4                                            |
| `tsconfig.json`   | ✅                 | 路径别名 `@/*` → `./*`                                                                               |

### 缺失文件（M1 剩余，需创建以修复构建）

| 文件                           | 职责                                          |
| ---------------------------- | ------------------------------------------- |
| `lib/site-config.ts`         | 导航项 `siteNav` + `siteMeta`（layout/page 已引用） |
| `components/Placeholder.tsx` | 统一占位符组件（image/icon/logo）                    |
| `components/ThemeToggle.tsx` | 暗色切换按钮（client）                              |
| `components/Navbar.tsx`      | 顶部导航 + 移动端菜单（client）                        |
| `components/Footer.tsx`      | 页脚 + 社交占位                                   |
| `app/chat/page.tsx`          | 智能问答 stub（M1 先建空壳避免 404）                    |
| `app/knowledge/page.tsx`     | 知识库 stub                                    |
| `app/growth/page.tsx`        | 成长中心 stub                                   |
| `PLACEHOLDERS.md`            | 占位符位置清单 + 替换说明（交付物）                         |

### 其它状态

- **npm install**：在本机进行中（后台任务，无输出）。**新设备上直接 `npm install` 重装即可，无需关心本机状态**。
- **git**：**未初始化**（新设备解压后 `git init` 再做首次 commit）
- **node_modules**：本机可能未装完；新设备以 `npm install` 结果为准，**不要**把本机 node_modules 拷过去（含平台相关原生二进制，换设备跑不了）

---

## 4. 完整任务计划（PRD 对齐 · M1–M4）

> 流程约束：每完成一个模块 → 记录实现内容 → git commit → 提供测试方法 → 主动询问用户后续方案 + 优化建议。**代码优化轮次总计不超过两次。**

### M1 脚手架 + 占位符系统 + 布局壳【进行中】

- [x] 脚手架（Next.js + TS + Tailwind v4）
- [x] 设计 token（globals.css）
- [x] 临时首页 + layout 框架
- [ ] **补齐缺失文件**（见上表）修复构建
- [ ] git init + 首次 commit
- [ ] 测试：`npm run dev` 起服务，4 个路由可访问，主题切换可用，移动端菜单可用

### M2 首页 + 智能问答

- 首页：Hero（个人 IP 占位 + 一句话 + CTA）+ 四重目标导览卡片 + 数据展示（知识库成长占位）+ 进入问答/知识库 CTA + 游戏 mini 进度
- 智能问答 `/chat`：Agent 对话流（mock 流式打字）+ 引用卡片占位 + 多轮上下文 + 多模态输入按钮占位（图/语音/文件）

### M3 知识库浏览 + 成长中心

- 知识库 `/knowledge`：6 模块入口卡片 + 标签云 + 条目列表 + 详情（摘要 + 关联推荐占位）
- 成长中心 `/growth`：进度条 + 等级徽章 + 成就墙 + 焦虑产物池录入流（特殊燃料通道，占位）

### M4 交互串通 + a11y + 交付

- 导航闭环（首页→问答→知识库→成长中心）
- 响应式（桌面+移动）+ 无障碍（色彩对比/焦点/ARIA/表单标签）
- 交付物：文件结构说明、`PLACEHOLDERS.md`（占位符位置与替换）、测试用例/步骤

---

## 5. 设计规范

### 颜色 token（已定义于 globals.css，亮/暗双套）

| Token                | 亮色      | 暗色      | 用途     |
| -------------------- | ------- | ------- | ------ |
| `--background`       | #ffffff | #0a0a0f | 页面底    |
| `--foreground`       | #0f172a | #ededf2 | 主文字    |
| `--card`             | #ffffff | #14141c | 卡片底    |
| `--muted`            | #f1f5f9 | #1c1c26 | 次级底    |
| `--muted-foreground` | #64748b | #94a3b8 | 次级文字   |
| `--border`           | #e2e8f0 | #262633 | 边框     |
| `--primary`          | #6366f1 | #818cf8 | 主色（靛蓝） |
| `--accent`           | #14b8a6 | #2dd4bf | 强调（青绿） |
| `--ring`             | #6366f1 | #818cf8 | 焦点环    |

Tailwind 工具类映射：`bg-background` `text-foreground` `bg-card` `bg-muted` `text-muted-foreground` `border-border` `bg-primary` `text-primary-foreground` `bg-accent` `ring-ring` 等均可用。

### 暗色模式

- `@custom-variant dark (&:where(.dark, .dark *));` 已配置 → `dark:` 变体生效
- `<html>` 加 `.dark` 类即暗色
- layout 内联脚本读取 `localStorage.theme` / `prefers-color-scheme` 防闪
- `ThemeToggle` 切换并写 `localStorage.theme`

### 字体

系统字体栈（含中文字体回退：Noto Sans SC / PingFang SC / Microsoft YaHei）。**不要重新引入 next/font/google**。

---

## 6. 占位符规范（核心约束）

### Placeholder 组件设计（待创建 `components/Placeholder.tsx`）

```tsx
// 推荐实现（接手 agent 可直接用）
import { cn } from "@/lib/utils";

type Props = {
  kind?: "image" | "icon" | "logo";
  label: string;            // 用途描述，如 "Hero 头像" / "心理学模块"
  className?: string;       // 尺寸/圆角等
  ratio?: string;           // 如 "16/9"，用 inline style aspect-ratio
};

export function Placeholder({ kind = "image", label, className, ratio }: Props) {
  const prefix = kind === "image" ? "IMG" : kind === "icon" ? "ICON" : "LOGO";
  return (
    <div
      role="img"
      aria-label={label}
      style={ratio ? { aspectRatio: ratio } : undefined}
      className={cn(
        "flex items-center justify-center border border-dashed border-border bg-muted text-muted-foreground rounded-lg",
        className
      )}
    >
      <span className="select-none text-xs font-medium tracking-wide">
        [{prefix}: {label}]
      </span>
    </div>
  );
}
```

### 使用约定

- **内容级图片/图标/Logo**（Hero 配图、模块图标、作品封面、成就勋章、头像、社交图标、Logo）→ **必须用 `<Placeholder>`**
- **功能性微图标**（主题切换 ☀️/🌙、移动菜单 ☰/✕、滚动箭头）→ 可用文字字形，**不算设计素材**（在 `PLACEHOLDERS.md` 注明此区分）
- 占位文案格式：`[IMG: 用途]` / `[ICON: 名称]` / `[LOGO]`
- **禁止**引入任何真实图片/SVG 资产（`public/*.svg` 默认脚手架文件可删，未被引用）

---

## 7. 文件结构（规划）

```
ai-kb-website/
├── app/
│   ├── globals.css          ✅ 设计 token
│   ├── layout.tsx           ⚠️ 需补依赖
│   ├── page.tsx             ✅ M1 临时首页（M2 替换）
│   ├── chat/page.tsx        ⬜ M2 智能问答
│   ├── knowledge/page.tsx   ⬜ M3 知识库
│   └── growth/page.tsx      ⬜ M3 成长中心
├── components/
│   ├── Placeholder.tsx      ⬜ 占位符组件
│   ├── ThemeToggle.tsx      ⬜ 主题切换
│   ├── Navbar.tsx           ⬜ 导航
│   └── Footer.tsx           ⬜ 页脚
├── lib/
│   ├── utils.ts             ✅ cn()
│   └── site-config.ts       ⬜ 站点配置
├── PLACEHOLDERS.md          ⬜ 占位符清单（交付物）
├── HANDOFF.md               ✅ 本文档
├── package.json / tsconfig.json / next.config.ts / postcss.config.mjs
└── public/                  （脚手架默认 svg，可删）
```

---

## 8. 运行方式（跨设备通用）

> 本项目在**另一台设备**上由另一个 AI 接手。本机绝对路径（`C:\Users\LYGY\.workbuddy\binaries\...`、`D:\ChatCut\...`）在目标设备上**不存在**，请勿照抄。按下方流程在目标设备上跑。

### 8.1 把项目转移到新设备

1. 在本机把项目**打包**（务必排除 `node_modules`、`.next`、`.git` 等）：
   ```powershell
   # PowerShell，在本机执行；仅打包源码与配置，不带走 node_modules
   Compress-Archive -Path 'D:\ChatCut\projects\ai-kb-website' -DestinationPath 'D:\ChatCut\projects\ai-kb-website.zip' -Force
   # 若压缩包含 node_modules，解压后删除即可
   ```
   或：用压缩软件选中 `ai-kb-website` 文件夹 → 右键"发送到压缩(zipped)"，手动去掉 `node_modules`/`.next`。
2. 把 `ai-kb-website.zip` 拷到新设备任意目录并解压，得到 `ai-kb-website/`。
3. **不要**把本机 `node_modules` 一起带走（含平台相关原生二进制，换设备跑不了）。

### 8.2 目标设备环境要求

- 安装 **Node.js 22 LTS（或更高）**（Next.js 16 需 Node ≥ 20.9，建议 22）；安装包自带 npm。
- 操作系统不限（Windows / macOS / Linux 均可），命令中的路径换成各自系统的。
- **不需要** yarn / pnpm，用 npm 即可。

### 8.3 在目标设备上运行

```bash
cd <解压后的 ai-kb-website 目录>
npm install            # 首次安装依赖（新设备必须重装，本机状态无关）
npm run dev            # 开发服务器 → http://localhost:3000
npm run build          # 生产构建验证（M1 修复后应通过）
npm run lint           # ESLint 检查
```

- 若 `npm install` 慢，可切国内镜像：`npm config set registry https://registry.npmmirror.com`
- 命令一律用通用 `node` / `npm`，**不要写本机绝对路径**。

---

## 9. 接手须知（关键）

1. **先修复构建**：创建 `lib/site-config.ts`、`components/Placeholder.tsx`、`components/ThemeToggle.tsx`、`components/Navbar.tsx`、`components/Footer.tsx`（layout.tsx 已引用它们）。再建 3 个 stub 路由页。然后 `npm run dev` 验证 4 路由可访问。
2. **git init** 后首次 commit（当前仓库未初始化 git）。
3. **占位符优先**：任何图片/图标位置用 `<Placeholder>`，不引真实素材。
4. **勿改技术栈**：Next.js 16 + Tailwind v4 + 系统字体 + class 暗色，已定。
5. **流程约束**：每模块 commit + 测试方法 + 主动征询用户 + 优化建议；优化轮次 ≤ 2。
6. **PRD 优先**：页面/模块严格对齐 PRD 4 页面与 6 知识模块，勿擅自加页面（如知识付费/社区等留后续阶段）。
7. **视觉**：现代作品集美学（卡片、渐变、双主题、平滑滚动），参考抖音视频风格但内容是 PRD 的 AI 知识库站。

---

## 10. 已写文件内容速查（供接手 agent 对齐）

### `lib/site-config.ts`（待创建，layout 已引用）

```ts
export const siteNav = [
  { label: "首页", href: "/" },
  { label: "智能问答", href: "/chat" },
  { label: "知识库", href: "/knowledge" },
  { label: "成长中心", href: "/growth" },
] as const;

export const siteMeta = {
  title: "个人 AI 知识库 · Demo 原型",
  description: "基于 PRD 搭建的个人专属 AI 知识库对外服务网站原型（占位符版，后期素材替换）",
};
```

### `app/layout.tsx`（已写）

- lang=zh-CN，suppressHydrationWarning
- `<head>` 内联 themeScript 防闪
- body: Navbar + main + Footer
- metadata 用 siteMeta

### `app/globals.css`（已写）

- `@import "tailwindcss"` + `@custom-variant dark`
- :root / .dark 双套 token
- `@theme inline` 映射颜色 + 字体
- base: 边框色、smooth scroll、focus-visible 焦点环

### `app/page.tsx`（已写，M1 临时）

- Placeholder logo + 标题 + 说明 + Hero 配图占位（M2 替换为正式首页）

---

## 11. 相关交付文档（本机 `D:\知识库\`，新设备按需携带）

- `阶段三任务拆解.md` — 阶段三 6 工作流/16 任务/3 里程碑
- `阶段三开源调研与实现方案.md` — 后端 RAG 方案（Khoj/AnythingLLM/MaxKB 对比）
- `阶段三网站Demo调研与实现方案.md` — 前端网站方案（Lobe Chat/xiaoyu-digital-garden 等对比）

— END —
