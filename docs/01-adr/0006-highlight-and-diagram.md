# ADR-0006 代码高亮与图表

- 状态：已采纳
- 日期：2026-11-28
- 关联：ADR-0003

## 背景

技术类分享的成败一半在代码块。需要：多语言、主题跟随幻灯片、**同步渲染**（不能每次输入都闪一次空白），以及尽量小的首屏体积。

## 决策

- **高亮：Shiki**，采用 ADR-0003 的"两遍渲染"：先 `md.parse` 收集 fence 语言 → `await highlighter.loadLanguage(...)` → 在 highlight 回调里同步 `codeToHtml`。
- 预载语言：`ts, js, json, vue, html, css, python, bash, md, yaml`；其余首次出现时按需加载（`loadLanguage`），该页先以纯文本渲染、加载完成后标记该页缓存失效并重编译。
- 代码主题：随幻灯片主题走（浅色主题→`github-light`，深色→`github-dark`），只加载实际用到的两个。
- **图表：Mermaid**，`import('mermaid')` 懒加载；渲染在 `nextTick` 后批量执行，把 `<pre class="mermaid-src">` 替换成 SVG；失败时保留源码并给出错误提示，**不让整页编译失败**。

## 备选方案

| 方案 | 优点 | 缺点 / 否决理由 |
|---|---|---|
| **Shiki（采纳）** | 输出与 VS Code 一致，色彩语义最准；支持双主题；离线可用 | 语言包大 → 用按需加载化解；API 异步 → 用两遍渲染化解 |
| highlight.js | 同步、极轻、语言自动识别 | 配色与 VS Code 有差异；行内 token 精度略低 |
| Prism.js | 轻、插件多 | 与 markdown-it 集成靠第三方插件；主题跟随需换 CSS |
| CodeMirror 高亮引擎 | 复用编辑器 | 输出的是 DOM 而非 HTML 字符串，与 `v-html` 管线不搭 |
| Mermaid → 服务端渲染 | 稳定 | 违背纯前端前提 |

## 后果

- 收益：高亮质量最高；首屏只付"预载语言"的成本。
- 代价：首次出现新语言时该页会重编译一次（已通过缓存标记+重试隐藏）。

## 复评条件

- 若首屏 JS 仍超 500KB（gzip），改为按语言动态 `import` Shiki 语言包并引入骨架屏。
