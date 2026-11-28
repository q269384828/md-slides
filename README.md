# MD Slides

**把 Markdown 编译成幻灯片，全程在浏览器里完成。**

拖一个 `.md` 文件进窗口，立刻得到可演示、可打印的幻灯片。没有后端、没有构建步骤、文件不上传到任何服务器——解析、编排、渲染全部发生在浏览器运行时。

**在线试用**：<https://q269384828.github.io/md-slides/>

---

## 为什么不用 Slidev / Marp

| | Slidev | Marp | MD Slides |
|---|---|---|---|
| 解析发生在哪 | **构建期**（Node + Vite） | Node（CLI / 库） | **浏览器运行时** |
| 打开网页即用 | ❌ 需要 Node 与构建 | ⚠️ Web 版功能受限 | ✅ 纯静态 SPA |
| 布局能否由用户扩展 | 写 Vue 组件 | 只能写主题 CSS | **写一段 JSON** |
| 分页判定是否可解释 | ❌ 只有报错 | ❌ 无 | ✅ 每个 `---` 都有归因 |

设计取舍写在 [ADR-0020](docs/01-adr/0020-build-vs-adopt.md)，与开源方案的逐项对比在[调研文档](docs/02-design/05-prior-art.md)。

---

## 快速开始

```bash
pnpm install
pnpm dev        # http://localhost:5173
pnpm build      # 产物在 dist/，纯静态，可直接部署
```

其他命令：

```bash
pnpm test       # vitest（只测框架无关的 core）
pnpm lint       # oxlint
pnpm typecheck  # vue-tsc --noEmit
```

---

## 语法速览

```markdown
---
title: 我的分享
author: q269384828
theme: midnight
aspectRatio: 16/9
paginate: true
transition: slide
---

<!--
layout: cover
-->

# Markdown 到幻灯片

---

<!--
layout: two-cols
-->

# 分页与布局

左栏内容（默认槽位）

::right::

右栏内容

---

::: notes
只有演讲者能看到这段备注，演示时按 S 打开演讲者视图。
:::
```

完整规格见 [书写语法手册](docs/02-design/01-authoring-syntax.md)，要点：

- **分页**：独占一行的 `---` 或 `<!-- slide -->`；代码块与注释内部的不会被误切
- **单页指令**：页面开头的 HTML 注释内写 YAML
- **级联**：不带 `_` 的指令作用于本页及之后所有页；`_footer` 这类只作用于本页
- **槽位**：`::right::` 等标记切分内容，`::: tip` 这类三冒号是语义容器
- **自动分页**：`headingDivider: 2` 让普通文章直接变成幻灯片
- **渐进显示**：`::: steps` 逐条出现，`<!-- step -->` 手动分界；演示与浏览都支持 `→` / 滚轮
- **布局**：`default` `center` `cover` `intro` `section` `quote` `fact` `statement` `end` `full` `none` `two-cols` `two-cols-header` `image-left` `image-right` `image` `full-image`，也可以在 `deck.config.json` 里用 JSON 自定义

---

## 界面

- **结构树**：每页标题、布局、源码起止行号
- **诊断面板**：列出全文每一个候选分页符，标明「切页 / 在代码块内被忽略 / 属于 frontmatter」
- **设置面板**：主题、画布比例与逻辑宽度、页码、页脚、转场、入场动画、自动分页
- **演示模式**：`F5` 进入；`←/→` 翻页，`S` 演讲者备注，`O` 总览，`Esc` 退出；与浏览模式共用同一套翻页/分步语义
- **打印 / PDF**：`Ctrl/⌘ + P` 之前的「打印 / PDF」按钮，按逻辑画布尺寸逐页输出

---

## 架构

```
src/core/            ← 零 Vue 依赖的纯 TS 编译内核（可单测）
├─ splitter.ts         分页状态机 + 判定报告
├─ directives.ts       单页指令解析（含 _ 前缀 spot）
├─ slots.ts            ::name:: 槽位切分
├─ layout/             布局定义（数据）、槽位抽取、校验
├─ markdown/           markdown-it + KaTeX + 容器 + Shiki
└─ compile.ts          编排入口，返回可渲染的 Deck 模型

src/components/      ← 只负责把 Deck 渲染出来
src/composables/     ← 缩放、Mermaid、状态
docs/                ← 方案、ADR、语法规格、调研
```

`src/core` 不 import Vue：所有编排逻辑都是纯函数，`Deck` 模型可直接序列化，将来可以搬到 Worker。

---

## 文档

| 文档 | 内容 |
|---|---|
| [方案书](docs/00-plan.md) | 目标、范围、里程碑、验收标准 |
| [ADR 索引](docs/01-adr/README.md) | 20 篇架构决策，含备选方案与否决理由 |
| [书写语法手册](docs/02-design/01-authoring-syntax.md) | 权威语法规格 |
| [布局系统](docs/02-design/03-layout-system.md) | 布局如何用数据定义 |
| [分页与动效](docs/02-design/04-pagination-and-motion.md) | 分页规则、判定可见性、动效配置 |
| [开源方案调研](docs/02-design/05-prior-art.md) | Slidev / Marpit / reveal.js 对比与采纳清单 |
| [UI 规格](docs/02-design/02-ui-spec.md) | 布局、快捷键、可访问性 |
| [发布流程](docs/03-github-publish.md) | GitHub 建仓与部署 |

---

## 状态

阶段一（文件 + 配置 → 编排 → 展示）已完成。

后续阶段：在线编辑（CodeMirror 6）与增量编译、URL 分享、PPTX / PNG / 单文件 HTML 导出、多文档库。

## License

MIT
