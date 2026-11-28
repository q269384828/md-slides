# MD Slides · 方案书

> 状态：**v0.2（已按评审意见调整范围）** · 2026-11-28
> 工作区：`F:\code\my-github\md-slides` · 目标仓库：GitHub `q269384828/md-slides`

## 修订记录

| 版本 | 变更 | 触发 |
|---|---|---|
| v0.1 | 初始方案（含实时编辑 + 增量编译 + 四路导出） | — |
| **v0.2** | **阶段一收缩为「文件 + 配置 → 编排 → 展示」**；实时编辑、增量编译、URL 分享、PPTX/PNG 移至后续阶段（见 ADR-0013）；新增 3 篇设计文档回答"分页可见性 / 布局定义 / 动效配置" | 评审意见 |
| **v0.3** | **补齐开源方案调研**（Slidev / Marpit / reveal.js，见 [05-prior-art.md](./02-design/05-prior-art.md)）；采纳**指令级联 + `_` 单页**（ADR-0016）、**`::slot::` 槽位**（ADR-0017）、**`defaults`/`themeConfig`/`canvasWidth`**（ADR-0018）、**双语法模式 + `headingDivider`**（ADR-0019）；明确自研边界（ADR-0020） | "你怎么开始实现了，有参考开源方案吗" |
| **v0.4** | **只保留一套语法**（撤销 slidev-compat 设想，ADR-0019 重写）；阶段一交付完成：lint/typecheck/build 全绿、GitHub 仓库 + Pages 上线；追加**渐进显示**（ADR-0021），单测 46 例 | 评审意见 + 实机验证 |

> 阶段一验收标准见文末 §11。新增设计文档：
> - [03-layout-system.md](./02-design/03-layout-system.md) —— 布局如何用数据定义
> - [04-pagination-and-motion.md](./02-design/04-pagination-and-motion.md) —— 分页规则/可见性 与 动效配置
> - [05-prior-art.md](./02-design/05-prior-art.md) —— **Slidev / Marpit / reveal.js 调研与采纳清单**
> - [01-authoring-syntax.md](./02-design/01-authoring-syntax.md) —— **语法手册 v0.3（权威规格）**

---

## 1. 一句话定义

**纯前端**的 Markdown → 幻灯片编译器：左侧写 Markdown，右侧**实时**编译成 16:9 幻灯片，可全屏演示，并可导出 PDF / PPTX / PNG / 单文件 HTML。

没有后端、没有账号、打开网页即用；文档数据默认只存在浏览器本地。

---

## 2. 背景与目标

把"写稿"和"排版"合并成一件事：作者只维护一份 Markdown，版式由主题 + 布局指令决定，改一行文字立刻看到成片效果。相比 Keynote / PowerPoint，收益是**版本可 diff、可复用、可代码化**；相比 Marp / Slidev，本项目额外提供**可视化双栏实时编辑**、**PPTX 结构化导出**与**URL 分享**。

### 目标（按优先级）

| 级别 | 目标 | 验收口径 |
|---|---|---|
| G1 | 实时编译 | 输入到预览更新 < 100ms（本机、100 页以内） |
| G2 | 演示可用 | 全屏、键盘翻页、进度条、演讲者备注 |
| G3 | 交付可用 | 导出 PDF（矢量、可打印）、PPTX（可再编辑）、PNG |
| G4 | 工程可用 | `pnpm build` 通过、`oxlint` 零告警、`vue-tsc` 零错误、核心逻辑有单测 |
| G5 | 可分享 | Markdown 压缩进 URL hash，链接打开即还原整份幻灯片 |

### 非目标（v1 明确不做）

- 协作编辑 / 云端存储 / 账号体系（无后端）
- 动画时间轴编辑、元素拖拽排版（坚持"文本即真相"）
- 逐像素还原 PPTX（只做结构化导出，见 ADR-0009）
- 移动端编辑（仅保证演示与预览可看）

---

## 3. 用户故事

1. 作为演讲者，我把写完的 `.md` 拖进页面，立刻看到整套幻灯片，改错别字时预览同步变化。
2. 作为作者，我用 `<!-- layout: center -->` 之类的指令控制单页版式，不写 HTML。
3. 作为演讲者，我按 `F5` 全屏，用方向键翻页，按 `S` 打开演讲者视图看备注和下一页。
4. 作为交付者，我点"导出 PDF"拿到能直接投屏/发邮件的文件。
5. 作为分享者，我把当前文档生成短链接，对方打开即看到同样内容。

---

## 4. 架构

```mermaid
flowchart LR
  subgraph Editor["编辑区"]
    CM["CodeMirror 6<br/>Markdown 源码"]
  end

  subgraph Core["编译内核 (src/core)"]
    FM["frontmatter 解析<br/>(yaml)"]
    SP["分页器<br/>--- / <!-- slide -->"]
    DR["指令解析<br/>HTML 注释 YAML"]
    MD["markdown-it<br/>+ 容器/表格/任务列表"]
    EX["异步增强<br/>Shiki / KaTeX / Mermaid"]
    CACHE["按页内容哈希<br/>增量编译缓存"]
  end

  subgraph Render["渲染层"]
    SC["SlideCanvas 1280×720<br/>transform: scale()"]
    TH["缩略图条"]
    PR["演示模式 / 演讲者视图"]
  end

  OUT["导出<br/>PDF · PPTX · PNG · HTML"]
  LS[("localStorage 自动保存")]
  URL["URL Hash (lz-string)"]

  CM -->|debounce 60ms| FM --> SP --> DR --> MD --> EX --> CACHE --> SC
  CACHE --> TH
  CACHE --> PR
  CACHE --> OUT
  CM <--> LS
  CACHE --> URL
```

### 编译管线（7 步）

```
源文本
 1. 摘出文件头 frontmatter（全局配置：theme / aspectRatio / paginate ...）
 2. 按 ^---$ 或 ^<!-- slide -->$ 切页
 3. 每页头部若为 <!-- ... --> 且内容是 YAML，解析为页面指令（layout / class / background）
 4. markdown-it 解析为 token（env 带上页面序号）
 5. 收集本页代码块语言 → 按需装载 Shiki 语言包 → 同步高亮渲染 token
 6. 抽取 ::: notes 内容作为演讲者备注，从正文中移除
 7. 输出 CompiledSlide { html, notesHtml, meta, warnings }
```

第 5 步是"异步两遍渲染"的关键：**先 parse 拿 token，再 await 装载语言，最后 render**。这样既保留了 Shiki 的准确性，又不阻塞 UI 线程，还能按页缓存。

---

## 5. 目录结构（已实现）

```
md-slides/
├─ docs/                       # 方案 + ADR + 设计说明（随代码提交）
│  ├─ 00-plan.md
│  ├─ 01-adr/                  # 0013–0020 为调研后新增
│  └─ 02-design/
├─ src/
│  ├─ core/                    # 框架无关的纯 TS 内核（零 Vue 依赖）
│  │  ├─ types.ts  config.ts  directives.ts  directive-values.ts
│  │  ├─ frontmatter.ts  splitter.ts  slots.ts  compile.ts
│  │  ├─ layout/               types / builtin / extract / registry
│  │  └─ markdown/             createMarkdown / containers / math / highlight
│  ├─ components/              Toolbar / Outline / Stage / Canvas / Thumb / Settings / Present / Empty
│  ├─ composables/             useFitScale / useMermaid
│  ├─ themes/themes.css        5 套主题（CSS 变量）
│  ├─ styles/                  base / slide / print
│  ├─ samples/demo.md          内置示例（?raw 内联）
│  ├─ App.vue  main.ts
├─ tests/                      splitter / config / directives / compile（39 例）
├─ index.html  vite.config.ts  vitest.config.ts
├─ tsconfig.json  .oxlintrc.json  .editorconfig  .gitignore
└─ README.md
```

**关键约束：`src/core` 不 import vue。** 编译内核可被 CLI 或 Worker 复用，也便于单测。

---

## 6. 功能清单（按阶段）

### 阶段一 · 本次交付：**文件 + 配置 → 编排 → 展示**

| 功能 | 说明 | 归属 |
|---|---|---|
| 文件加载 | 拖拽 / 选择 `.md`；可选同名 `deck.config.json`；内置示例一键载入 | 输入 |
| 配置合并 | 默认值 < frontmatter < `deck.config.json` < 设置面板 | 输入 |
| 分页 | `---`（独占一行）或 `<!-- slide -->`；fence/comment 状态机保护 | 编排 |
| 结构可见性 | **分页诊断**：列出全文每个候选分隔符的行号与"是否切页/为何不切"；结构树显示每页起止行；单页源码片段 | 编排 |
| 页面指令 | `layout / class / background / backgroundOpacity / fit / transition / animate` | 编排 |
| 布局系统 | 8 个内置布局（**数据定义**）+ 用户自定义 `layouts` + 槽位校验 | 编排 |
| 内容类型 | 标题/段落/列表/表格/任务列表/引用/图片/代码/公式/容器（notes·left·right·tip·warn·info） | 编排 |
| 主题 | 5 套内置（2 浅 3 深），CSS 变量驱动，全局 + 单页 `class` 叠加 | 展示 |
| 画布 | 1280×720 逻辑画布 + `transform: scale()`，三种比例（16:9 / 4:3 / 16:10） | 展示 |
| 幻灯片浏览 | 结构树（标题/布局/行号/警告）+ 缩略图条 + 大图预览 | 展示 |
| 演示模式 | 全屏、方向键翻页、进度条、页码、总览 `O`、演讲者备注 `S` | 展示 |
| 动效 | 页面转场（none/fade/slide/zoom）+ 内容入场（none/fade/fade-up/fade-left）+ `prefers-reduced-motion` 降级 | 展示 |
| 打印 PDF | `@media print` 逐页输出，矢量 | 交付 |
| 代码高亮 / 公式 / 图表 | Shiki（按需语言）、KaTeX、Mermaid（懒加载） | 编排 |

### 阶段二 · 待你确认后启动

实时编辑（CodeMirror 6）· 60ms 防抖 · 按页哈希增量缓存 · URL 分享（lz-string）· 自动保存 · 溢出自动缩字

### 阶段三 · 记录

PPTX 结构化导出 · PNG 导出 · 单文件 HTML 导出 · 多文档库 · 自定义主题编辑器 · Worker 内编译

---

## 7. 技术选型速览

完整对比见 `docs/01-adr/`。

| 领域 | 选型 | 被否决的主要方案 |
|---|---|---|
| 框架 | Vue 3.5 `<script setup>` + TS | Nuxt、React |
| 构建 | Vite 7 | webpack |
| 质量 | **oxlint** + vue-tsc + vitest | ESLint+Prettier、Biome |
| Markdown | markdown-it 14 | remark/unified、marked |
| 高亮 | Shiki（异步两遍渲染） | highlight.js、Prism |
| 公式 | KaTeX（自写 markdown-it 插件） | markdown-it-katex、MathJax |
| 编辑器 | CodeMirror 6 | Monaco、textarea |
| 幻灯片引擎 | 自建 1280×720 画布 + `transform: scale()` | reveal.js、Slidev、CSS zoom |
| 导出 | 打印 PDF / pptxgenjs / html-to-image / 自拼 HTML | 服务端渲染 |
| 持久化 | localStorage + URL hash | IndexedDB、后端 |

---

## 8. 里程碑

| # | 里程碑 | 交付物 | 完成判据 |
|---|---|---|---|
| M0 | 方案评审 | 本文件 + 12 篇 ADR | 你确认 |
| M1 | 工程骨架 | Vite+Vue+TS+oxlint 可跑、`pnpm dev` 出白页 | build & lint 通过 |
| M2 | 编译内核 | core 全套 + vitest 全绿 | 单测覆盖切页/指令/公式/缓存 |
| M3 | 实时编辑 UI | 编辑器 + 预览 + 缩略图 + 主题 | 手测改字即变 |
| M4 | 演示能力 | 全屏演示 + 演讲者视图 + 快捷键 | 手测翻页/备注 |
| M5 | 导出与分享 | PDF/PPTX/PNG/HTML + URL | 各导出一次成功 |
| M6 | 发布 | README + 截图 + git 历史 + GitHub 仓库 | 远端可见 |

---

## 9. 验收标准

- [ ] `pnpm install && pnpm build` 成功，无 TS 报错
- [ ] `pnpm lint` 零告警
- [ ] `pnpm test` 全绿
- [ ] 100 页压测：连续输入无明显掉帧（手动 + 缓存命中率观察）
- [ ] 内置 demo 覆盖全部布局与主题，导出 PDF 无排版溢出
- [ ] 断网可用（除 CDN 字体/首屏外，全部本地打包）

---

## 10. 风险与对策

| 风险 | 影响 | 对策 |
|---|---|---|
| Shiki 语言包体积大 | 首屏慢 | 只预载 js/ts/html/css/python/json/shell/vue，其余按需 `loadLanguage` |
| 中文排版（字体回退、标点） | 观感差 | 字体栈内置 `PingFang SC / Microsoft YaHei / Noto Sans SC`；行高与字距单独调 |
| 长内容溢出画布 | 演示事故 | 指令 `fit: shrink`（按内容自动缩字号）+ 编辑器内溢出高亮告警 |
| 打印 PDF 分页不准 | 交付质量 | `@page { size: ...; margin: 0 }` + 每页独立 `page-break-after`，单页独立 usePrint 模式 |
| pptxgenjs 与主包体积冲突 | 首屏 | 动态 `import()`，导出时才下载 |
| 浏览器差异（Safari 全屏/缩放） | 演示失败 | 用 `transform` 而非 `zoom`；全屏 API 带 fallback |
