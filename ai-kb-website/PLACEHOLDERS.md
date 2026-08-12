# 占位符清单（PLACEHOLDERS.md）

> 本项目所有内容级图片 / 图标 / Logo 一律使用 `<Placeholder>` 组件，不引入真实素材。后期用户上传替换时，按下表逐个替换即可。

## 使用约定

- **内容级素材**（Hero 配图、模块图标、成就勋章、头像、社交图标、Logo）→ 必须用 `<Placeholder kind="image|icon|logo" label="用途" />`
- **功能性微图标**（主题切换 ☀️/🌙、移动菜单 ☰/✕）→ 用文字字形，不算设计素材，无需替换
- 占位文案格式：`[IMG: 用途]` / `[ICON: 名称]` / `[LOGO]`

## 当前占位符位置

| 位置 | 文件 | 占位符 | 替换说明 |
|---|---|---|---|
| 个人 IP 头像/Logo | `app/page.tsx` Hero | `[LOGO: 个人 IP 头像/Logo]` | 圆形头像或品牌 Logo |
| Hero 主视觉 | `app/page.tsx` Hero | `[IMG: Hero 主视觉配图]` | 首页主视觉横幅（21:9） |
| 四重目标图标 ×4 | `app/page.tsx` 四重目标卡片 | `[ICON: 疗愈/陪伴/SOP/IP]` | 每张卡片一个主题图标 |
| 知识模块图标 ×6 | `app/page.tsx` 六模块网格 | `[ICON: 各模块名]` | 心理学/主播/管理/防骗/成长/焦虑池 |
| 问答页底部 banner | `app/chat/page.tsx` 输入区下方 | `[IMG: 问答页底部banner（可选）]` | 可替换为标语图或直接删除 |
| 知识模块图标 ×6 | `app/knowledge/page.tsx` 模块入口 | `[ICON: 各模块名]` | 与首页六模块图标可复用 |
| 等级徽章图标 ×6 | `app/growth/page.tsx` 等级徽章 | `[ICON: 徽章-各名称]` | 成就徽章图案（圆形） |
| 社交图标 ×3 | `components/Footer.tsx` | `[ICON: 社交-微信/B站/抖音]` | 真实社交入口图标/二维码 |

## 已移除（实现后不再需要）

- ~~`app/page.tsx` M1 临时首页占位~~ → M2 正式首页已替换
- ~~`app/chat/page.tsx` 问答对话区占位~~ → M2 智能问答已实现（mock）
- ~~`app/knowledge/page.tsx` 知识模块浏览区占位~~ → M3 知识库浏览已实现（mock 数据）
- ~~`app/growth/page.tsx` 成长可视化区占位~~ → M3 成长中心已实现（mock 数据）

## 替换方式

1. 真实素材放入 `public/`（如 `public/images/hero.png`）
2. 将对应 `<Placeholder ... />` 替换为 `<Image>`（next/image）或 `<img>`，并保留原 `label` 作为 `alt`
3. 替换后在本表中划掉对应行
