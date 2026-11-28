---
title: Markdown 到幻灯片
subtitle: 写你该写的，排版交给编译器
author: q269384828
date: 2026-11-28
theme: midnight
aspectRatio: 16/9
paginate: true
transition: fade
animate: fade-up
---

<!--
layout: cover
-->

# Markdown 到幻灯片

---

<!--
layout: default
-->

# 一份文件，三层结构

- **输入**：一个 `.md` 文件（可选一份 `deck.config.json`）
- **编排**：分页 → 指令 → 布局 → 槽位抽取
- **展示**：1280×720 逻辑画布，等比缩放到任意屏幕

> 不需要打开设计软件，也不需要在 PPT 里对齐像素。

::: notes
只有演讲者能看到这段备注。演示时按 S 打开演讲者视图。
:::

---

<!--
layout: two-cols
-->

# 分页与布局是两件事

::: left
### 分页
- `---` 独占一行
- 或者 `<!-- slide -->`
- 代码块内部的 `---` 不算

### 指令
页面开头的 HTML 注释里写 YAML：

```yaml
layout: center
class: emerald
```
:::

::: right
### 布局
- default / center / cover
- section / quote
- two-cols / image-right
- full-image
- 以及你自己定义的布局

> 布局是数据，不是组件。
:::

---

<!--
layout: section
-->

# 代码 · 公式 · 图表

全部在浏览器里完成

---

<!--
layout: default
-->

# 代码高亮

```ts
import { compileDeck } from './core/compile'

const deck = await compileDeck(source, {
  fileConfig,
  overrides: { theme: 'aurora' },
})

for (const slide of deck.slides) {
  console.log(slide.number, slide.layoutName, slide.title)
}
```

---

<!--
layout: center
-->

# 公式

$$
\int_{0}^{1} x^{2}\,\mathrm{d}x = \frac{1}{3}
$$

行内也能写：$E = mc^2$，复杂度 $\mathcal{O}(n\log n)$。

---

<!--
layout: default
-->

# 图表

```mermaid
flowchart LR
  A[Markdown] --> B[分页]
  B --> C[布局抽取]
  C --> D[画布渲染]
  D --> E[演示 / 打印]
```

---

<!--
layout: quote
-->

> 好的幻灯片不是被设计出来的，
> 是被编译出来的。

---

<!--
layout: default
-->

# 表格与任务列表

| 能力 | 状态 | 说明 |
| --- | --- | --- |
| 分页诊断 | ✅ | 每一处 `---` 都有解释 |
| 布局校验 | ✅ | 非法定义自动降级 |
| 代码高亮 | ✅ | Shiki，按需加载语言 |
| 打印 PDF | ✅ | 与预览完全一致 |

- [x] 编排内核
- [x] 结构检查器
- [ ] 在线编辑（阶段二）

---

<!--
layout: default
-->

# 渐进显示

::: steps
- 演示时按一次 → 出现第一条
- 再按一次出现第二条
- 列表项会自动逐条出现
:::

<!-- step -->

这一步用 `<!-- step -->` 手动分界。

---

<!--
layout: end
-->

# 谢谢

把 `.md` 文件拖进窗口即可
