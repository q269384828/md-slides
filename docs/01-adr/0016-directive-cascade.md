# ADR-0016 指令向后级联，`_` 前缀表示"仅本页"

- 状态：已采纳（修订 ADR-0004 的"每页独立"语义）
- 日期：2026-11-28
- 关联：ADR-0004、ADR-0018、调研文档 §4

## 背景

原设计里，单页指令（`layout` / `class` / `background` / `transition`）只对本页生效，下一页必须重写。
对照 Marpit 后发现两件事：

1. `header` / `footer` / `paginate` / `class` 这类配置，**天然是"从这里开始都这样"**，逐页重复既啰嗦又易错；
2. Marpit 已经给出成熟解法：local directive 作用于**当前页及之后所有页**，加 `_` 前缀则只作用于当前页（spot）。语义与 CSS 层叠一致，作者无需新心智模型。

## 决策

### 两级作用域

```markdown
<!--
class: section-dark
footer: 内部技术分享
-->

# 第一页（开始带上 footer 与深色 class）

---

# 第二页（自动继承）

---

<!--
_footer:
_background: /img/x.png
-->

# 第三页（只在这一页去掉 footer、加背景）
```

- **继承型指令**：`class`、`footer`、`header`、`paginate`、`transition`、`animate`、`background`、`backgroundOpacity`、`size`。
- **`_` 前缀**：`_class` / `_footer` / `_background` … 只影响当前页，且**不写回继承链**。
- **页面级专属**（不参与继承）：`layout`、`title`、`hide`、`zoom`、`notes`。
  - `layout` 若也级联会导致"忘了写就一直是两栏"，反直觉；因此 `layout` 必须每页显式给（或走 `defaults`）。
- 显式清除继承值：`footer: ''`（空字符串）而不是 `null`，避免 YAML 里 `~` 的歧义。

### 优先级（从低到高）

```
内置默认值
  < headmatter
  < headmatter.defaults（对页级指令的默认值）
  < 继承链（前面页面的非 spot 指令）
  < 本页指令
  < 本页 spot 指令（_ 前缀）
```

### `paginate` 的四种取值（照抄 Marpit）

| 值 | 显示页码 | 递增计数 |
|---|---|---|
| `true` | ✅ | ✅ |
| `false` | ❌ | ✅ |
| `hold` | ✅ | ❌ |
| `skip` | ❌ | ❌ |

封面页不占号就用 `_paginate: skip`。

## 备选方案

| 方案 | 优点 | 否决理由 |
|---|---|---|
| **继承 + spot（采纳）** | 表达力强、与 CSS 直觉一致、Marp 用户零学习 | 需要一次 fold，且有"隐性状态"——靠结构检查器显示每页**最终生效值**来化解 |
| 每页独立（原方案） | 无隐式状态、最可预测 | `footer` 每页重写；长 deck 维护成本高 |
| 只支持全局 + 单页 | 简单 | 中间态（"从第 5 页开始换主题色"）无法表达 |

## 后果

- 收益：样板配置只需写一次；`_` 前缀给出精确覆盖能力。
- 代价：必须提供"该页最终生效指令"的可视化，否则隐性状态会变成调试噩梦 → 已列入结构检查器。

## 复评条件

- 若实测发现用户对继承感到困惑（问卷或 issue），退回到"仅全局 + 单页"，保留 `_` 语法作为兼容别名。
