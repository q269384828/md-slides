# ADR-0014 布局以「数据」定义，而非组件

- 状态：已采纳
- 日期：2026-11-28
- 关联：ADR-0005、ADR-0013

## 背景

需要回答"layout 模板怎么定义"。若每种布局写一个 Vue 组件，会带来：新增布局必须改代码并重新构建、用户无法扩展、插槽语义散落、难以单测。

## 决策

采用 **`LayoutDefinition` 数据模型 + 单一通用渲染器**：

- `grid`：CSS `grid-template-columns / rows / areas` 字符串；
- `slots`：`{ key, area, select, empty, align }` 列表；
- `select`：从该页 token 流中"取什么"的声明式选择器（title / heading / container / image / list / quote / body）；
- 两阶段抽取：具体槽位先取，`body` 兜底拿剩余（详见 `docs/02-design/03-layout-system.md`）；
- 渲染器只有一个：按 `grid-template-areas` 摆位，`v-html` 注入槽位 HTML。

布局来源优先级：**内置表 < `deck.config.json` 的 `layouts` < frontmatter 的 `layouts`**（同名后者覆盖前者）。加载时做校验（area 与 grid 是否匹配、`body` 是否重复等），失败降级 `default` 并告警。

## 备选方案

| 方案 | 优点 | 缺点 / 否决理由 |
|---|---|---|
| **数据 + 通用渲染器（采纳）** | 用户可自定义、零构建扩展、可单测、语义集中 | 极特殊的版式（如任意绝对定位装饰）表达不了 → 用 `class` + 主题 CSS 补 |
| 一布局一 Vue 组件 | 灵活度最高 | 扩展需改代码；8 个组件重复大量结构；难测 |
| 只用 CSS class（如 Marp） | 实现最轻 | 只能改样式，不能改内容归位；作者要手写容器 |
| Web Component 插件 | 真正可插拔 | 复杂度与收益不匹配 |
| JSON Schema 驱动表单 | 可视化编辑 | 属于阶段三（主题/布局编辑器），数据模型已为其铺路 |

## 后果

- 收益：布局成为"文档里的配置"，可复制、可分享、可版本化；渲染一致性由唯一渲染器保证。
- 代价：需要维护抽取算法与校验器（约 200 行，单测覆盖）。

## 复评条件

- 出现数据模型无法表达的版式（如三维透视、自定义绘图）时，允许布局声明 `component` 字段指向一个可选 SFC，作为逃生舱。
