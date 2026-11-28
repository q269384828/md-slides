# 分页规则、可见性 与 动效

> **v0.3 修订**：
> 1. 单页指令改为**向后级联**，`_` 前缀仅本页（[ADR-0016](../01-adr/0016-directive-cascade.md)）；
> 2. 新增 `headingDivider`（按标题自动分页）与 `slidev-compat` 模式（[ADR-0019](../01-adr/0019-syntax-modes.md)）；
> 3. `paginate` 支持 `hold` / `skip`。
> 下文第一节的"判定规则"仍成立，只需在"步骤 0"前增加一条"若 `headingDivider` 开启，先按标题预切"。

> 回答：**① 我怎么知道某个 .md 会怎么分页？ ③ 动画能不能配？**

---

## 一、分页：规则必须可预测，且必须"看得见"

### 1.1 判定规则（严格按顺序执行）

```
输入源文本
 ├─ 步骤 0：统一换行为 \n
 ├─ 步骤 1：若第 1 行是 `---` 且后面存在另一个 `---`
 │            → 该区间是【文件级 frontmatter】，不参与分页
 ├─ 步骤 2：从 frontmatter 之后逐行扫描，维护三个状态：
 │            fence   （``` 或 ~~~ 开启，同类同长度以上才闭合）
 │            comment （<!-- 开启，--> 闭合）
 │            quote   （跨行的 > 引用块，仅用于告警提示）
 ├─ 步骤 3：只有【不在 fence 内、不在 comment 内】且整行 trim 后匹配
 │            ^-{3,}$            或            ^<!--\s*slide\s*-->$
 │           的行才是分页符
 ├─ 步骤 4：页 = 两个分页符之间的内容；去掉首尾空行
 ├─ 步骤 5：空页丢弃并记 warning
 └─ 步骤 6：每页若以「HTML 注释 + YAML 映射」开头 → 解析为单页指令并从正文移除
```

**为什么这样定**（对应 ADR-0004）：

| 冲突场景 | 处理 |
|---|---|
| YAML 边界 vs 分页符 | frontmatter 只认文件头；单页元数据走 HTML 注释 → 永不歧义 |
| 代码块里的 `---` | fence 状态机拦住（这是最常见的误切页来源） |
| 多行 HTML 注释里的 `---` | comment 状态机拦住 |
| YAML 内部用 `---` 分隔多文档 | 同上，被 comment 状态机拦住 |
| Setext 标题（`标题\n---`） | **会被当分页**（Marp 同样行为）。步骤 3 检测"上一行非空"时产出 info 提示，建议改用 `##` |
| `<!-- slide -->` | 显式分页，优先级最高，永不被误判 |

### 1.2 "看得见"是第一等需求 → 结构检查器

解析器不只返回结果，还返回 **`SplitReport`**：

```ts
interface SeparatorInfo {
  line: number;            // 1-based 行号
  text: string;            // 原行内容
  kind: 'dash' | 'comment';
  used: boolean;           // 是否真的切了页
  reason?: 'in-fence' | 'in-comment' | 'leading-frontmatter' | 'trailing-empty';
}

interface SplitReport {
  totalLines: number;
  frontmatterRange: [number, number] | null;
  separators: SeparatorInfo[];   // 全文所有候选分隔符及其命运
  slides: Array<{ number: number; startLine: number; endLine: number; firstLine: string }>;
}
```

UI 上有三处直接回答"它会怎么分页"：

1. **左侧结构树**：`01 · 封面           L1–L14   layout:cover`
2. **分页诊断面板**：把所有 `---` 列出来，标明「切页 / 在代码块内被忽略 / 属于 frontmatter」，点击跳到对应页。
3. **单页源码片段**：选中某页时，右下角可展开该页的原始 Markdown（只读）与起止行号 —— 用户能亲眼核对"为什么从这里断开"。

> 结论：**不靠猜。规则是确定的，工具把每一次判定都列出来给你看。**

---

## 二、动效：三级可配，默认克制

### 2.1 配置项

| 级别 | 配置 | 取值 | 作用范围 |
|---|---|---|---|
| 页面转场 | `transition` | `none` `fade` `slide` `zoom` | 全局 / 单页覆盖 |
| 转场时长 | `transitionDuration` | ms，默认 300 | 全局 |
| 内容入场 | `animate` | `none` `fade` `fade-up` `fade-left` | 全局 / 单页覆盖 |
| 入场间隔 | `animateDelay` | ms，默认 60（逐块递增） | 全局 |
| 分步显示 | `fragment` | `none` `manual` | 全局（`manual` 时按 `<!-- fragment -->` 切步） |

写在 frontmatter / `deck.config.json` / 设置面板任意一处，优先级：**面板 > 配置文件 > frontmatter > 默认值**。

```yaml
---
transition: slide
transitionDuration: 320
animate: fade-up
animateDelay: 60
---
```

单页覆盖：

```html
<!--
transition: zoom
animate: none
-->
```

### 2.2 实现方式

- 转场：Vue `<Transition :name="transitionName">`，纯 CSS `@keyframes`；`slide` 用 `--dir`（前进 +1 / 后退 -1）做方向感知。
- 入场：`.slide.is-entering .slot > *` 逐个子元素 `animation-delay: calc(var(--i) * var(--animate-delay))`，`--i` 由渲染器按 DOM 顺序注入（0..n），最多 12 个。
- 分步：`::: steps`（或裸 `<!-- step -->`）把内容切成 steps，浏览/演示模式下 `→` 先在页内推进 step，到末步才翻页；隐藏只改 `opacity`，保留占位（见 ADR-0021、ADR-0022）。
- **强制约束**：`@media (prefers-reduced-motion: reduce)` 时全部退化为 `none`——无障碍优先于炫技。

### 2.3 为什么默认是 `fade` 而不是更花哨的

技术分享的观众在看内容，不在看特效。默认 300ms 的 fade 让"换页"这件事被感知到即可；`slide`/`zoom` 留给需要强调节奏的场合。

---

## 三、阶段划分（本次先做到哪）

| 阶段 | 内容 | 状态 |
|---|---|---|
| **阶段一（本次）** | 文件 + 配置 → 编排（分页/指令/布局/槽位）→ 界面展示（画布/缩略图/结构树/诊断/演示）；转场与入场动画可配 | 实现中 |
| 阶段二 | 实时编辑（CodeMirror）、按页增量编译、URL 分享 | 待定 |
| 阶段三 | PPTX / PNG 导出、多文档库、自定义主题编辑器 | 待定 |

> 说明：阶段一已经把"编译内核"做成无 Vue 依赖的纯函数，阶段二接入编辑器时只需把 `compile()` 接到输入事件上，**不需要重写**。
