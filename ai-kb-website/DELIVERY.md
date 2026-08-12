# 交付说明 · 个人 AI 知识库网站 Demo（M4 最终交付）

> 版本：M4 交付版（2026-08-10）
> 范围：严格按 PRD 的**纯前端原型**，4 页面 + 占位符系统 + 双主题；不接真实 RAG 后端（智能问答为 mock 流式回复）

## 一、四个页面（PRD 对齐）

| 页面 | 路由 | 内容 | PRD 依据 |
|---|---|---|---|
| 首页 | `/` | Hero（个人 IP 占位）+ 四重目标导览 + 知识库成长数据 + mini 进度 + 六模块网格 | 一·概述 + 二·四重目标 |
| 智能问答 | `/chat` | Agent 对话流（mock 流式）+ 引用卡片 + 多轮上下文 + 多模态输入占位 | 四·对外输出 |
| 知识库 | `/knowledge` | 6 模块入口筛选 + 标签云 + 条目列表 + 详情（摘要+关联推荐占位） | 三·6 大知识模块 |
| 成长中心 | `/growth` | 等级进度 + 徽章墙 + 成就墙 + 焦虑产物池录入流 | 四·游戏化 + 三·焦虑产物池 |

## 二、文件结构

```
ai-kb-website/
├── app/
│   ├── globals.css          设计 token（亮/暗双套）+ Tailwind v4 映射 + base 样式
│   ├── layout.tsx           布局壳：防闪脚本 + 跳转链接 + Navbar/Footer
│   ├── page.tsx             首页
│   ├── chat/page.tsx        智能问答（client，mock 流式）
│   ├── knowledge/page.tsx   知识库浏览（client，筛选/详情）
│   └── growth/page.tsx      成长中心（client，等级/徽章/产物池）
├── components/
│   ├── Placeholder.tsx      统一占位符组件（image/icon/logo）
│   ├── ThemeToggle.tsx      主题切换（useSyncExternalStore）
│   ├── Navbar.tsx           顶部导航（桌面+移动端，aria-current）
│   └── Footer.tsx           页脚（导航+社交占位）
├── lib/
│   ├── site-config.ts       导航项 + 站点元信息
│   ├── knowledge-data.ts    知识库 mock 数据（14 条目/6 模块/标签云）
│   └── utils.ts             cn() 工具
├── PLACEHOLDERS.md          占位符位置清单与替换说明（素材替换看这里）
├── DELIVERY.md              本文件
├── HANDOFF.md               交接文档（历史背景）
└── 启动Demo.bat             Windows 双击启动脚本
```

## 三、运行方式

```bash
npm install     # 首次
npm run dev     # 开发 → http://localhost:3000
npm run build   # 生产构建验证
npm run lint    # ESLint
```

Windows 用户也可双击 `启动Demo.bat`。

## 四、测试步骤

### 功能测试

| # | 步骤 | 预期 |
|---|---|---|
| 1 | 打开 `/` | Hero、四重目标 4 卡、成长数据卡、六模块网格正常展示 |
| 2 | 首页点「开始智能问答」 | 跳转 `/chat` |
| 3 | `/chat` 连发 3 条消息 | 每条有流式打字回复，完成后出现引用卡片；3 条回复内容不同 |
| 4 | `/knowledge` 点「心理学与情绪管理」再点标签 #焦虑 | 列表只剩同时满足的条目（e01/e03） |
| 5 | 点任意条目 | 右侧详情显示摘要+标签+关联推荐；点关联条目可跳转 |
| 6 | `/growth` 在焦虑产物池输入文字点「投入燃料」 | 燃料数 +1，出现鼓励语和本条记录 |
| 7 | 导航栏 4 个链接互点 | 各页面可达，当前页高亮 |

### 响应式测试

| # | 步骤 | 预期 |
|---|---|---|
| 8 | 浏览器窗口拖到 < 640px | 导航折叠为 ☰ 菜单，各页面卡片单列排列 |
| 9 | `/knowledge` 移动端 | 详情面板移到列表下方 |

### 无障碍测试

| # | 步骤 | 预期 |
|---|---|---|
| 10 | 页面加载后按 Tab | 首先聚焦「跳到主要内容」链接 |
| 11 | 全程只用 Tab/Enter 操作 4 页 | 所有交互元素可聚焦、有可见焦点环、可操作 |
| 12 | 读屏软件浏览 | 导航当前页有 `aria-current`，筛选按钮有 `aria-pressed`，进度条有进度语义，对话区为 log 区域 |

## 五、已知边界（Demo 范围内）

- 智能问答为前端 mock（3 条轮换），未接 RAG；对接真实后端时替换 `MOCK_REPLIES` 为 API 调用
- 焦虑产物池录入仅存页面内存，刷新清空；持久化属后端阶段
- 知识库数据为 `lib/knowledge-data.ts` 静态 mock
- 所有图片/图标为 `<Placeholder>` 占位，替换见 `PLACEHOLDERS.md`

## 六、后续对接方向（暖屿功能本体）

- `/chat` → 对接暖屿 FastAPI 后端的 WebSocket 流式聊天（已实现于 `companion/backend`）
- `/knowledge` → 对接知识库 CRUD + 检索 API（暖屿 B 阶段建设）
- `/growth` → 对接产物池持久化与真实等级数据
