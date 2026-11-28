# 书写语法手册（Authoring Spec v0.3）

> 修订依据：[05-prior-art.md](./05-prior-art.md)（Slidev / Marpit / reveal.js 调研）
> 本文件同时是**实现规格**与**用户文档**。

## 0. v0.2 → v0.3 变更

| 变更 | 说明 | 依据 |
|---|---|---|
| 指令**向后级联** | 非 `_` 前缀的页面指令作用于本页及后续页 | ADR-0016（Marpit） |
| `_` 前缀 = 仅本页 | `_footer` / `_background` … | ADR-0016（Marpit） |
| 新槽位语法 `::name::` | 不包裹内容，`::right::` 之后归右栏 | ADR-0017（Slidev） |
| 新增 `defaults` / `themeConfig` / `canvasWidth` | 全 deck 默认值、主题变量、逻辑宽度 | ADR-0018（Slidev） |
| 新增 `headingDivider` | 按标题自动分页 | ADR-0019（Marpit） |
| **不提供 `slidev-compat` 模式** | 只保留一套语法，不做运行时兼容 | ADR-0019 |
| `paginate` 支持 `hold` / `skip` | 封面不占页码 | ADR-0016（Marpit） |
| 布局词汇扩充 | `intro` `end` `full` `fact` `statement` `none` `image-*` `two-cols-header` | ADR-0017 |

---

## 1. 最小示例

```markdown
---
title: 你好，MD Slides
theme: midnight
---

# 第一页

---

# 第二页

- 支持列表
- 支持 `行内代码`
```

---

## 2. 单一语法

本项目**只有一套语法**，没有兼容模式、没有自动检测（ADR-0019）：

| 规则 | 取值 |
|---|---|
| 分页 | 独占一行的 `---`（≥3 连字符）或 `<!-- slide -->`；**不要求前后空行** |
| 单页元数据 | 只能是页面首个非空块的多行 HTML 注释 |
| 页首 `---` YAML | 不支持（那是文件级 headmatter 的位置） |

> 为什么不做 Slidev 兼容：它的分页判定依赖"`---` 后必须空行"，猜错时内容会静默并入 frontmatter。
> 那种规则需要**构建期报错**兜底；本项目在浏览器里运行，猜错就没人告诉你了。

---

## 3. 全局配置（文件头 headmatter）

```yaml
---
title: 我的分享
subtitle: 一句话说明          # 供 cover / intro 布局使用
author: q269384828
date: 2026-11-28

theme: midnight               # paper | minimal | solar | midnight | aurora
themeConfig:                  # → 注入 CSS 变量 --theme-<key>
  accent: '#f472b6'
  radius: 20px

aspectRatio: 16/9             # 16/9 | 4/3 | 16/10
canvasWidth: 1280             # 逻辑宽度；高度 = canvasWidth / ratio
paginate: true                # true | false | hold | skip
footer: 内部技术分享           # 页脚（继承型）

headingDivider: 0             # 0=关闭；2=遇到 h1/h2 自动分页；也可写 [1, 2]

transition: fade              # none | fade | slide | zoom
transitionDuration: 300       # 0~800 ms
animate: fade-up              # none | fade | fade-up | fade-left
animateDelay: 60              # 0~300 ms

defaults:                     # 给所有页面的页级指令默认值
  layout: default
  transition: fade
---
```

未知字段：**不报错**，忽略并给出"可用键列表"提示（保证向前兼容）。

---

## 4. 分页

### 4.1 三种方式

```markdown
（方式一：独占一行的 3 个及以上连字符）

---

（方式二：显式注释）

<!-- slide -->
```

```yaml
# 方式三：headmatter 里开启按标题自动分页
headingDivider: 2
```

`headingDivider` 与 `---` 可混用：先按 `---` 切段，再在每段内按标题级别切。

### 4.2 不会被误切的位置

| 位置 | 行为 |
|---|---|
| 代码块（``` / ~~~）内部 | 不切页，记为"在代码块内，已忽略" |
| 多行 HTML 注释内部 | 不切页 |
| frontmatter 内部 | 属于 frontmatter |
| 文件末尾的空页 | 丢弃并提示 |

状态机与 Slidev 一致（他们都做了这件事），但我们的判定更严格：**闭合 fence 必须同字符且长度不短于开启 fence**。

### 4.3 判定必须可见

解析结果带 `SplitReport`：每一处候选分隔符都记录 `行号 / 原文 / 是否切页 / 原因`。
UI 的"结构检查器"直接把这张表渲染出来，并对以下情况给出定位：

- 本页由 `headingDivider` 自动切出（显示触发标题的行号）
- 本页元数据来自哪一行（HTML 注释 / 页首 YAML / 块 frontmatter）
- 本页最终生效的指令（级联后的结果）

### 4.4 `slidev-compat` 的额外诊断

~~复刻 Slidev 的坑~~ —— 不提供该模式（ADR-0019）。
若检测到"页首 `---` 之后紧跟非空内容且下一个 `---` 出现在很近的位置"，会给出**提示**：
"这看起来像 Slidev 的单页 frontmatter 写法，本项目请改用 HTML 注释指令"。不自动替换，只提示。

---

## 5. 单页指令

### 5.1 写法

主写法：页面**第一个非空块**的 HTML 注释内写 YAML。

```html
<!--
layout: two-cols
class: emerald
background: /img/grid.png
backgroundOpacity: 0.25
-->
```

`slidev-compat` 模式额外接受：

> 不提供该模式。页首 `---` YAML 与 Block Frontmatter 均不支持（ADR-0019）。

### 5.2 级联与 spot

- **不带 `_`**：作用于本页**及之后所有页**（继承型）。
- **带 `_`**：仅作用于本页，且不写入继承链。

```markdown
<!--
class: chapter
footer: 第一章
-->

# 1.1（开始带 footer）

---

# 1.2（继续带 footer）

---

<!--
_footer:
-->

# 1.3（本页去掉 footer）
```

**不参与继承**的字段：`layout`、`title`、`hide`、`zoom`、`image`、`backgroundSize`。

### 5.3 字段表

| 字段 | 取值 | 继承 | 说明 |
|---|---|---|---|
| `layout` | 布局名 | ❌ | 缺省用 `defaults.layout` / `default` |
| `class` | 空格分隔的类名 | ✅ | 叠加在 `.slide` 上 |
| `background` | URL / 渐变 | ✅ | 整页背景 |
| `backgroundOpacity` | 0~1 | ✅ | 背景遮罩浓度，默认 0.35 |
| `backgroundSize` | CSS 值 | ❌ | 默认 `cover` |
| `image` | URL | ❌ | `image-*` / `image` 布局的图源 |
| `footer` / `header` | 字符串 | ✅ | 空字符串表示清除 |
| `paginate` | `true`/`false`/`hold`/`skip` | ✅ | |
| `transition` | `none`/`fade`/`slide`/`zoom` | ✅ | 覆盖全局 |
| `animate` | `none`/`fade`/`fade-up`/`fade-left` | ✅ | |
| `fit` | `none`/`shrink` | ✅ | 溢出时自动缩字 |
| `title` | 字符串 | ❌ | 只影响结构树/大纲 |
| `zoom` | number | ❌ | 本页整体缩放 |
| `hide` | boolean | ❌ | 跳过该页 |

---

## 6. 槽位

### 6.1 `::name::`（推荐）

独占一行的 `::name::` 之后的内容归该槽位；第一个标记之前归默认槽位。

```markdown
---
layout: two-cols
---

# 标题

左栏（默认槽位）

::right::

右栏
```

规则：

- 两冒号 = 槽位，三冒号 = 容器，互不冲突。
- 代码块内的 `::xxx::` 不生效。
- 未声明的槽位名 → 警告，内容退回默认槽位（**不丢内容**）。
- 同一槽位出现多次 → 按出现顺序拼接。

### 6.2 `::: container`（语义容器）

| 容器 | 用途 |
|---|---|
| `::: notes` | 演讲者备注（不渲染到页面） |
| `::: tip` / `::: warn` / `::: info` | 提示块，可带标题：`::: tip 注意` |
| `::: left` / `::: right` / `::: media` | 等价于同名槽位（兼容旧写法） |

### 6.3 布局 ↔ 槽位

| 布局 | 默认槽位 | 命名槽位 | 说明 |
|---|---|---|---|
| `default` | 正文 | — | 首个 H1 作标题 |
| `center` | 正文 | — | 水平垂直居中 |
| `cover` | 封面内容 | — | H1 + H2 + 段落 + 作者 |
| `intro` | 介绍内容 | — | 封面 + 一段简介 |
| `section` | 章节内容 | — | 超大标题 |
| `quote` | 引言 | — | 大字居中 |
| `fact` | 数字 | — | H1 作超大数字 |
| `statement` | 断言 | — | 超大一句话 |
| `end` | 结束内容 | — | 结束页 |
| `full` | 任意 | — | 无边距满版 |
| `none` | 任意 | — | 无任何布局样式 |
| `two-cols` | 左栏 | `right` | |
| `two-cols-header` | 通栏 | `left`, `right` | |
| `image-right` | 文字 | `media`（或 `image:`） | |
| `image-left` | 文字 | `media`（或 `image:`） | |
| `image` | 说明文字 | `media`（或 `image:`） | |
| `full-image` | 说明文字 | `media` | 图片铺满 |

---

## 7. 渐进显示（点一下出现一点）

两种写法，编号在同一页内连续（包括 `::right::` 分出的槽位）。

### `::: steps`（自动）

```markdown
::: steps
- 第一条
- 第二条
- 第三条
:::
```

- 容器内是**一个列表** → 每个顶层 `<li>` 一步（最常用）。
- 否则 → 每个顶层块（段落 / 代码块 / 表格）一步。

### `<!-- step -->`（手动）

```markdown
先给结论

<!-- step -->

再给推导
```

标记**之后**的块归入下一步；再来一个标记就再进下一步。

### 粒度边界（实测，v0.3）

`::: steps` 的粒度取决于容器**里面是什么**，不是按元素类型猜的：

| 容器内容 | 步数 | 说明 |
|---|---|---|
| 一个列表 | 每项一步 | 顶层 `<li>` 各一步；嵌套子项不单独分步 |
| 多个段落 / 代码块 / 图片 / 引用 | 每块一步 | 任意块级元素都可以，不限于列表 |
| `### 小标题` + 一个列表 | **2 步** | 标题 1 步 + **整个列表 1 步**（不是 3 步） |
| 一个表格 | 1 步 | 表格是单个块，不能逐行 |
| 两个列表（`-` 与 `1.`） | 2 步 | 每个列表各算一块 |

已知限制与写法变通：

| 想要 | 写法 |
|---|---|
| 小标题下逐条显示 | 标题移出容器，或拆成两个 `::: steps`（编号会连续，见下例） |
| 表格逐行 | 拆成多个表格，**每个表格前**加 `<!-- step -->` |
| 容器内部的 `<!-- step -->` | 目前**不生效**（只识别顶层块）；把标记写在容器外，或把内容拆成两个容器 |

```markdown
::: steps
### 小标题
:::

::: steps
- 第一条
- 第二条
:::
```

上例共 3 步：标题 → 第一条 → 第二条。步骤号在同一页内**跨容器、跨槽位连续**，所以拆成多个容器不影响节奏。

### 行为

| 场景 | 行为 |
|---|---|
| 演示模式 | `→` / 滚轮向下：先把本页分步走完，再翻页；`←` / 滚轮向上：反向 |
| 浏览模式 | 与演示一致的语义，右上角显示「分步 2 / 4」；点击结构树 / 缩略图跳转时直接展开到最后一步 |
| 进入演示 | 从**当前页第 0 步**开始（可以完整走一遍）；退出演示回到同一页并展开全部 |
| 缩略图 / 打印 | 始终全部显示 |
| 版式 | 隐藏只改透明度，**保留占位**，下方内容不会跳动 |
| 滚轮 | 阈值 24 + 380ms 节流，触控板惯性不会连跳多页 |

> 设计取舍见 [ADR-0021](../01-adr/0021-progressive-disclosure.md)；两个模式共用同一个导航状态机见 [ADR-0022](../01-adr/0022-unified-navigation.md)。

## 8. 备注（三种写法，等价）

```markdown
::: notes
容器写法
:::

<!-- 页末的最后一个 HTML 注释会被当作备注 -->

<!--
多行也可以
-->
```

判定顺序：`::: notes` 容器优先；否则取**页内最后一个 HTML 注释**（与 Slidev 一致），且该注释不能解析为有效指令。

演示模式按 `S` 查看。

---

## 9. 代码 / 公式 / 图表

````markdown
```ts
const a: number = 1
```
````

- 高亮：Shiki，按需加载语言；未知语言降级为纯文本。
- 行高亮 `{1,3-4}`：**仅解析、阶段一不渲染差异**。

```markdown
行内 $E = mc^2$

$$
\int_0^1 x^2 dx = \frac{1}{3}
$$
```

````markdown
```mermaid
flowchart LR
  A --> B
```
````

Mermaid 渲染失败时保留源码并标错，不影响整页。

---

## 10. 布局定义（用户可扩展）

`deck.config.json` 或 headmatter 的 `layouts` 字段：

```json
{
  "name": "sidebar",
  "label": "左窄栏 + 右正文",
  "grid": {
    "columns": "0.32fr 0.68fr",
    "rows": "auto 1fr",
    "areas": ["\"title title\"", "\"side body\""],
    "gap": "40px"
  },
  "padding": "64px",
  "slots": [
    { "key": "title", "area": "title", "select": { "kind": "title" } },
    { "key": "side", "area": "side", "select": { "kind": "slot", "name": "side" }, "empty": "skip" },
    { "key": "body", "area": "body", "select": { "kind": "body" } }
  ]
}
```

选择器类型：`title` · `heading` · `slot` · `container` · `image` · `list` · `quote` · `meta` · `body`。

---

## 11. 与 Slidev / Marp 的差异（不承诺运行时兼容）

| 能力 | Slidev | Marp | 本项目 |
|---|---|---|---|
| 解析位置 | 构建期（Node + Vite） | Node | **浏览器运行时** |
| `---` 分页 | 需前后空行 | ✅ | ✅ 无需空行 |
| 每页 frontmatter | ✅ | ❌ | ❌（只用 HTML 注释） |
| 指令级联 | ❌ | ✅ | ✅ |
| `_` 单页指令 | — | ✅ | ✅ |
| `::slot::` | ✅ | ❌ | ✅ |
| 备注 | 页末 HTML 注释 | HTML 注释 | `::: notes` 或页末注释 |
| `headingDivider` | ❌ | ✅ | ✅ |
| `defaults` / `themeConfig` | ✅ | ❌ | ✅ |
| 布局自定义 | 写 Vue 组件 | 写主题 CSS | **写 JSON** |
| 渐进显示 | `v-click` / `<v-clicks>` | `*` 列表标记 | `::: steps` / `<!-- step -->` |
| Vue 组件 / `v-click` | ✅ | ❌ | ❌ 非目标 |

> 迁移既有 deck 不在运行时做，而是在阶段三提供一次性 `convert` 命令（显式、可审查）。
