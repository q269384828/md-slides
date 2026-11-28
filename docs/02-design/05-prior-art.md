# 开源方案调研（Prior Art）

> 目的：在写死语法之前，先看成熟方案怎么解决"分页 / 配置 / 布局 / 备注 / 动效"这五件事，
> 明确哪些**照抄**、哪些**改良**、哪些**明确不学**。
> 调研时间：2026-11-28

---

## 0. 结论先行

| 结论 | 说明 |
|---|---|
| **分页歧义是行业共同难题** | Slidev 用"`---` 后必须空行"这个脆弱约定 + 事后报错；Marpit 干脆放弃"每页 frontmatter"，只允许文件头一个 frontmatter。我们选 Marpit 路线，并额外把判定过程可视化 |
| **必须支持指令级联** | Marpit 的 local directive 会作用于**后续所有页**，`_` 前缀才是单页。这个语义比"每页各写一遍"强得多，`header/footer/paginate` 尤其明显 |
| **槽位语法要跟 Slidev 对齐** | Slidev 用 `::right::` 切槽，不要求包裹内容。我们原来用 `::: left` 容器，迁移成本高，改为两者都支持、以 `::name::` 为主 |
| **配置要有 `defaults` 与 `themeConfig`** | Slidev 的 `defaults:` 给全 deck 设默认 frontmatter，`themeConfig` 注入 CSS 变量——这两条极便宜且实用 |
| **不建议直接用 Slidev/Marp 替换自研** | 见 §6，但代价是必须**保持语法兼容子集**，否则用户没有迁移理由 |
| **保留我们唯一的硬差异** | 纯浏览器运行 + 布局即数据 + 分页判定可视化。这三条 Slidev/Marp 都不做 |

---

## 1. 调研对象

| 项目 | 版本 | 形态 | 源码/文档 |
|---|---|---|---|
| Slidev | main（2026-11） | Vite 应用，构建期生成 SPA/PDF | `packages/parser/src/core.ts`、`docs/guide/syntax.md`、`docs/custom/*` |
| Marpit（Marp 内核） | main | markdown-it 插件集 | `docs/directives.md` |
| reveal.js | 4.x/5.x | 浏览器演示框架 + markdown 插件 | `revealjs.com/markdown` |
| 本项目 | v0.2 | 纯浏览器编译器 | `docs/` |

---

## 2. 五维对比

| 维度 | Slidev | Marpit / Marp | reveal.js | 本项目 v0.2（改前） |
|---|---|---|---|---|
| 分页符 | `---`（前后需空行） | `---` | `^\r?\n---\r?\n$`（可配正则） | `---` 独占一行即可 |
| 单页配置 | 每页开头 `---` YAML | **仅 HTML 注释** | `<!-- .slide: data-x="y" -->` | HTML 注释 YAML |
| 配置级联 | 否（`defaults` 给全局默认） | **是**，local 影响后续页；`_` 仅本页 | 否 | 否 |
| 布局 | Vue 组件 + 命名插槽 | 无（靠 theme CSS + class） | 无（HTML 结构） | 数据定义（grid + selector） |
| 槽位语法 | `::right::` | — | — | `::: left` 容器 |
| 备注 | 页末最后一个 HTML 注释 | HTML 注释（非指令时） | `Note:` 前缀 | `::: notes` 容器 |
| 动效 | `transition` + `clicks` + `v-click` | 无 | `data-transition` + `.element: fragment` | `transition` / `animate` |

---

## 3. Slidev 拆解

### 3.1 分页算法（源码 `packages/parser/src/core.ts`）

```ts
for (let i = 0; i < lines.length; i++) {
  const line = lines[i].trimEnd()
  if (inHtmlComment) { inHtmlComment = advanceHtmlCommentState(rawLine, true); continue }

  if (line.startsWith('---')) {
    await slice(i)                                  // ① 先把上一页切出来
    const next = lines[i + 1]
    if (line[3] !== '-' && next?.trim()) {           // ② 不是 4 个连字符，且下一行非空
      start = i                                      // ③ 这个 --- 属于新页，是 frontmatter 开头
      for (i += 1; i < lines.length; i++)
        if (lines[i].trimEnd() === '---') break       // ④ 找闭合
      contentStart = i + 1
    }
  }
  else if (code fence) { 跳到闭合行 }
  else { inHtmlComment = advanceHtmlCommentState(rawLine, false) }
}
```

**读出来的事实：**

1. **判定依据是"下一行是否为空"**，不是"有没有闭合的 `---`"。
   - `---\n\n# 标题` → 分页
   - `---\nlayout: center\n---\n\n# 标题` → 单页 frontmatter
   - `# A\n---\n# B`（无空行）→ **被当成 frontmatter 开头**，若后面没有 `---` 闭合，`# B` 会被吞进"frontmatter"里
2. 因此官方文档写 "Use `---` padded with a new line"；代码里还专门加了 `isMisplacedFrontmatter()` 检测并报错：
   `Missing blank line after "---": the content below it was parsed as frontmatter and ignored.`
3. `----`（4 个以上连字符）永远当分页符，因为 `line[3] !== '-'` 不成立——这是他们留的"确定分隔符"。
4. 代码块与 HTML 注释状态机与我们的实现思路一致（我们更严格：还校验 fence 字符与长度）。
5. 备注 = 页内**最后一个** HTML 注释，且必须紧贴页尾。
6. 支持第二种写法：页首 ```yaml 代码块作为 frontmatter（Block Frontmatter），好处是能语法高亮/被格式化。

**我们的判断**：这套启发式对作者是隐式契约，写错时症状是"内容凭空消失"。我们的做法保留"`---` 独占一行即分页"（更宽容，不需要空行约定），并把每个候选分隔符的判定结果列出来，让错误可见而不是靠事后报错。

### 3.2 配置体系

- **Headmatter**（第一页 frontmatter）= 整份 deck 配置。字段极多，值得抄的有：
  `theme`、`title`、`author`、`aspectRatio`、`canvasWidth`、`transition`、`colorSchema`、`fonts`、`defaults`、`themeConfig`、`export`、`presenter`、`selectable`、`wakeLock`。
- **Per-slide**：`layout`、`class`、`background`、`transition`、`clicks`、`clicksStart`、`zoom`、`title`、`level`、`hide`、`hideInToc`、`src`、`routeAlias`、`preload`、`dragPos`。
- **`defaults:`**：给所有页的默认 frontmatter（省去每页重复）。
- **`themeConfig:`**：注入 `--slidev-theme-<key>` CSS 变量，主题自己消费。
- **`aspectRatio` + `canvasWidth`**：逻辑画布宽高两个独立参数，比只暴露比例更可控。

### 3.3 布局与槽位

- 内置布局是 Vue 组件：`center` `cover` `default` `end` `fact` `full` `image-left` `image-right` `image` `iframe*` `intro` `none` `quote` `section` `statement` `two-cols` `two-cols-header`。
- 槽位写法：

```md
---
layout: two-cols
---
# Left        ← 默认插槽

::right::

# Right       ← 命名插槽
```

- `image-left/right/image` 用 `image:` 字段给图，而不是 `background:`；另有 `backgroundSize`。

### 3.4 动效

`transition`（全局/单页）、`clicks`（本页点击步数）、`v-click` / `v-click.hide` / `v-after` 指令、`clickAnimation` 预设。

---

## 4. Marpit / Marp 拆解

| 概念 | 规则 |
|---|---|
| 载体 | HTML 注释 **或** 文件头 frontmatter，内容都是 YAML |
| Global directives | `theme`、`style`、`headingDivider`、`lang`；同键多次出现**取最后一个** |
| Local directives | `paginate`、`header`、`footer`、`class`、`backgroundColor`、`backgroundImage`、`backgroundPosition`、`backgroundRepeat`、`backgroundSize`、`color` |
| 级联 | **local directive 作用于定义页与之后所有页** |
| Spot | `_` 前缀（如 `_class`、`_paginate`）表示仅当前页 |
| 分页 | `---`；另有 `headingDivider: 2` 按标题级别自动分页 |
| `paginate` | `true` / `false` / `hold`（显示但不递增）/ `skip`（隐藏且不递增） |
| 扩展 | `customDirectives.global/local` 可注册自定义指令 |

**这是本项目配置系统的直接蓝本**：级联 + spot 的表达力明显强于"每页各写一遍"，而且语义与 CSS 层叠一致，作者容易理解。

---

## 5. reveal.js 拆解

| 机制 | 写法 |
|---|---|
| 分页 | `data-separator` 正则，默认 `^\r?\n---\r?\n$` |
| 备注 | `data-separator-notes`，默认 `notes?:` 前缀 |
| 单页属性 | `<!-- .slide: data-background="#ff0000" -->` |
| 元素属性 | `<!-- .element: class="fragment" data-fragment-index="2" -->` |
| 片段 | `.fragment` + `data-fragment-index` 控制顺序 |

**借鉴点**：把"分页/备注/属性"全部做成**可配置正则或前缀**，而不是写死。我们用 `fragmentMarkers` 与 `notes` 两种备注写法即可覆盖。

---

## 6. 为什么不直接用 Slidev / Marp（ADR-0020 摘要）

| 理由 | 说明 |
|---|---|
| **运行位置** | Slidev 需要 Node + Vite 构建，导出 PDF 需要 Playwright；本项目是"打开网页、拖入 md、立刻演示"，零安装 |
| **布局可扩展性** | Slidev 加布局要写 Vue 组件并重新构建；Marp 只有 theme CSS，无法改"内容放哪"。我们让布局成为**可序列化数据**，用户写 JSON 就能加布局 |
| **分页可解释性** | 两家都不提供"为什么这里断了"的视图；我们把每次判定列出来 |
| **交付目标** | 阶段三要做 PPTX（结构化可编辑），Slidev/Marp 都不提供 |
| **代价** | 功能广度远不如 Slidev（无 Vue 组件、无 Monaco、无录制、无 addons）。因此必须**兼容其语法子集**，让用户的既有 deck 能低摩擦迁移，而不是逼他们学一套新格式 |

---

## 7. 采纳清单

| 机制 | 来源 | 结论 | 落地位置 |
|---|---|---|---|
| 指令向后级联 | Marpit | **采纳** | ADR-0016 |
| `_` 前缀 = 仅本页 | Marpit | **采纳** | ADR-0016 |
| `paginate: hold / skip` | Marpit | **采纳** | ADR-0016 |
| `headingDivider` 自动分页 | Marpit | **采纳** | ADR-0019 |
| 自定义指令注册表 | Marpit | **采纳（内部）** | ADR-0018 |
| `defaults:` 全 deck 默认 | Slidev | **采纳** | ADR-0018 |
| `themeConfig` → CSS 变量 | Slidev | **采纳** | ADR-0018 |
| `aspectRatio` + `canvasWidth` | Slidev | **采纳** | ADR-0018 |
| 页级 `title` / `hide` / `zoom` | Slidev | **采纳** | ADR-0018 |
| `::slot::` 槽位标记 | Slidev | **采纳** | ADR-0017 |
| `image:` + `backgroundSize` | Slidev | **采纳** | ADR-0017 |
| 布局名对齐（intro/end/fact/statement/full/image-*） | Slidev | **部分采纳** | ADR-0017 |
| 每页 `---` frontmatter | Slidev | **仅兼容模式** | ADR-0019 |
| Block frontmatter（```yaml 页首） | Slidev | **采纳（兼容模式）** | ADR-0019 |
| `v-click` / Vue 组件 / Monaco | Slidev | **不采纳**（非目标） | — |
| `.slide:` / `.element:` 注释属性 | reveal.js | **不采纳**（YAML 指令已覆盖） | — |
| 分页/备注正则可配 | reveal.js | **采纳思路**（固定两种即可） | ADR-0019 |

---

## 8. 对已写代码的影响评估

已落地的 `src/core` 需要改造的部位**很集中**，UI 层不受影响：

| 文件 | 改动 | 规模 |
|---|---|---|
| `core/splitter.ts` | 增加 `headingDivider`；增加 `slidev-compat` 模式（空行判定 + 页首 YAML） | ~60 行 |
| `core/directives.ts` | 支持 `_` 前缀；改为"返回原始键值"由上层做级联合并 | ~40 行 |
| `core/compile.ts` | 每页先算"合并后的有效指令"（fold），再解析 layout | ~30 行 |
| `core/layout/extract.ts` | 先按 `::name::` 预切段，再走槽位抽取 | ~50 行 |
| `core/config.ts` | 增加 `defaults` / `themeConfig` / `canvasWidth`；页级配置类型 | ~50 行 |

> 结论：**现在补课的成本很低**（约 230 行改动，全部在可单测的纯函数里），但换来了语法兼容性与更强的配置表达力。
