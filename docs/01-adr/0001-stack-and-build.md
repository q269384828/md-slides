# ADR-0001 技术栈与构建

- 状态：已采纳
- 日期：2026-11-28
- 关联：无

## 背景

需要一个"浏览器内 Markdown → 幻灯片"的单页应用。内容全部在客户端处理，无后端、无账号、无路由深层需求。

约束：
- 用户指定 Vue 3 + TypeScript；
- 需要一套能表达"幻灯片模板 + 主题变量"的样式方案；
- 构建产物要能直接丢到 GitHub Pages / 任意静态托管。

## 决策

- **框架**：Vue 3.5，统一用 `<script setup lang="ts">`，不用 Options API，不引 Pinia（状态量小，`reactive` + composable 足够）。
- **构建**：Vite 7（`@vitejs/plugin-vue`），SPA 单入口 `index.html`。
- **类型**：`vue-tsc --noEmit` 做类型门禁，`strict: true`。
- **样式**：原生 CSS（CSS 变量 + 作用域 scoped），不引 Tailwind / UnoCSS / Sass。

## 备选方案

| 方案 | 优点 | 否决/采纳理由 |
|---|---|---|
| **Vue 3 + Vite（采纳）** | SFC 天然分离"模板/逻辑/样式"；生态轻；编译增量快 | 与"主题 = 一组 CSS 变量"的设计最契合 |
| Nuxt | SSR、文件路由、自动导入 | 本工具无 SEO / 无后端，SSR 徒增复杂度；GitHub Pages 静态部署也更麻烦 |
| React + Vite | 生态最大 | 用户指定 Vue；且 SFC 的 scoped CSS 在"主题化幻灯片"场景更省事 |
| Svelte | 包体最小 | 团队熟悉度未知；生态与示例少于 Vue |
| 纯 Web Component | 无框架依赖 | 复杂状态（分页缓存、演示模式）手写成本高，DX 差 |

**为什么不用 Tailwind / Sass**：主题切换依赖"同一份 CSS 变量在不同 `data-theme` 下取不同值"，Tailwind 的原子类会把这层语义打散；Sass 的编译期变量无法运行时切主题。原生 CSS 变量 + 少量 BEM 命名已足够，且少一个构建环节。

## 后果

- 收益：类型严格、热更新快、产物纯静态、主题可运行时切换。
- 代价：无 SSR（不需要）；复杂应用态需手写 composable（可控）。

## 复评条件

- 出现"需要多页路由 + 分享服务端渲染"的需求时，重新评估 Nuxt。
- 页面级 CSS 体积超过 200KB 且难以拆分时，再考虑引入原子化方案。
