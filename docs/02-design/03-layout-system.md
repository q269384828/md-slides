# 布局系统：用「数据」定义模板

> **v0.3 修订**：槽位书写从 `::: left` 容器改为 **`::name::` 标记**（与 Slidev 对齐），
> `selector` 新增 `{ kind: 'slot', name }`；`container` 选择器仅用于 `::: tip` 这类语义容器。
> 详见 [ADR-0017](../01-adr/0017-slot-syntax.md)。下文其余内容（grid / 两阶段抽取 / 校验）不变。

> 回答：**layout 的模板到底怎么定义？**
> 结论：**布局是纯数据（LayoutDefinition），不是 Vue 组件。** 一个通用渲染器负责把它变成 grid。

---

## 1. 为什么不用「一个 Vue 文件 = 一种布局」

| 做法 | 问题 |
|---|---|
| 每种布局一个 SFC | 新增布局要改代码、要重新构建；用户无法自定义；插槽语义散落在模板里 |
| 布局 = 一堆 CSS class | 只能改样式，不能改"内容放哪"；换布局要作者手写容器标记 |

幻灯片版式的本质是两件事：**画布怎么切块**（grid） + **每块从 Markdown 里取什么**（selector）。
这两件事都能用数据描述，于是：

- 内置布局 = 内置数据表；
- 用户自定义 = 在 `deck.config.json` 里塞一个对象；
- 渲染器只有一份，天然一致，`layout` 全部可单测。

---

## 2. 数据模型

```ts
/** 从一个页面的 Markdown token 流里"取什么" */
export type ContentSelector =
  | { kind: 'title' }                                  // 首个 H1；若存在紧随其后的段落且页面无其它 H2，则并入作为副标题
  | { kind: 'heading'; level: 1 | 2 | 3 }              // 指定级别的首个标题
  | { kind: 'container'; name: string }                // ::: left / ::: quote … 容器内容
  | { kind: 'image' }                                  // 首个图片节点
  | { kind: 'list' }                                   // 首个列表
  | { kind: 'quote' }                                  // 首个引用块
  | { kind: 'meta'; key: 'author' | 'subtitle' | 'date' }
  | { kind: 'body' };                                  // 兜底：所有未被其它槽位消费的块

export interface SlotDefinition {
  key: string;                 // 槽位标识，同时成为 DOM 类名 .slot--<key>
  area: string;                // 对应 grid-template-areas 中的区域名
  select: ContentSelector;
  /** 选不到内容时：skip=不占位（自动塌缩）/ reserve=保留空区域 */
  empty?: 'skip' | 'reserve';
  /** 区域内容对齐 */
  align?: 'start' | 'center' | 'end';
}

export interface LayoutDefinition {
  name: string;
  label: string;
  description?: string;
  grid: {
    columns: string;           // 如 '1fr 1fr'
    rows: string;              // 如 'auto 1fr'
    areas: string[];           // 如 ['"title title"', '"left right"']
    gap?: string;              // 默认 '32px'
  };
  padding?: string;            // 默认 '72px'
  slots: SlotDefinition[];
  /** 内容高于画布时：clip=裁掉并告警 / shrink=自动降字号 */
  overflow?: 'clip' | 'shrink';
}
```

**校验规则**（加载时执行，失败降级为 `default` 并告警）：
1. `slots[].area` 必须出现在 `grid.areas` 里；
2. `area` 命名不能重复映射到多个槽位；
3. `select.kind === 'body'` 最多一个；
4. `name` 唯一（自定义覆盖内置时给出提示）。

---

## 3. 抽取算法（两阶段，可单测）

```
md.parse(pageSrc) ──▶ token[] (flatten → 顶层 block 列表)
                        │
   ┌────────────────────┴─────────────────────┐
   │ 阶段 A：先取「具体」槽位（title/container/image/…）│
   │   · 按 slots 声明顺序执行                    │
   │   · 每个 block 只能被消费一次（consumed[]）    │
   ├────────────────────────────────────────────┤
   │ 阶段 B：最后执行 body                        │
   │   · 拿剩下所有 block，保持原始顺序              │
   └────────────────────┬─────────────────────┘
                        ▼
       每个槽位独立 renderer.render(tokens) → html
                        ▼
       通用渲染器按 grid-template-areas 摆位
```

要点：
- **顺序敏感**：`body` 永远最后执行，否则会把 `left/right` 容器吞掉。
- **只渲染切片**：`md.renderer.render(tokens.slice(a, b), md.options, env)`，不重新解析。
- `notes` 容器在进入槽位分配**之前**就被摘走，任何布局都看不到它。

---

## 4. 内置布局

| name | grid（行×列） | 槽位映射 | 典型用法 |
|---|---|---|---|
| `default` | 单列 `auto 1fr` | title←title, body←body | 绝大多数内容页 |
| `center` | 单列 `1fr`，内容垂直居中 | title←title(居中), body←body | 金句、单点强调 |
| `cover` | 单列 `1fr` | title←title, subtitle←heading2\|meta.subtitle, meta←meta.author | 封面 |
| `section` | 单列 `1fr`，超大字 | title←title, body←body(弱化为说明) | 章节分隔 |
| `quote` | 单列 `1fr` | quote←quote\|body | 引言页 |
| `two-cols` | `auto 1fr` × `1fr 1fr` | title←title, left←container(left), right←container(right) | 对比、图文 |
| `image-right` | `1fr` × `1.1fr 0.9fr` | title←title, body←body, media←image | 图右文左 |
| `full-image` | 单图铺满 + 叠字 | media←image, caption←body | 大图冲击页 |

`two-cols` 的降级：若作者没写 `::: left` / `::: right`，则把 `body` 按顶层 block 数量**对半切**，并给出提示"建议使用 ::: left / ::: right 明确分栏"。

---

## 5. 用户自定义布局

`deck.config.json` 与 `frontmatter` 都接受：

```json
{
  "layouts": [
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
        { "key": "side",  "area": "side",  "select": { "kind": "container", "name": "side" }, "empty": "skip" },
        { "key": "body",  "area": "body",  "select": { "kind": "body" } }
      ]
    }
  ]
}
```

作者在页面上写：

```markdown
<!--
layout: sidebar
-->
# 本期重点

::: side
- 指标 A
- 指标 B
:::

正文段落……
```

**这就是"模板怎么定义"的完整答案：一张 grid 表 + 一组选择器，不含任何代码。**

---

## 6. 视觉与结构分离

| 层 | 决定什么 | 载体 |
|---|---|---|
| Layout | 区域骨架、内容归位 | `LayoutDefinition`（数据） |
| Theme | 颜色、字体、圆角、代码底色 | CSS 变量（`[data-theme]`） |
| Slide 指令 | 这一页用哪个 layout、加哪些 class、背景图 | HTML 注释 YAML |

所以"换模板不改内容，换主题不改模板"。

---

## 7. 与实现文件的对应关系

| 文件 | 职责 |
|---|---|
| `src/core/layout/types.ts` | 上述 TS 类型 + 校验器 |
| `src/core/layout/builtin.ts` | 8 个内置布局的数据表 |
| `src/core/layout/extract.ts` | 两阶段槽位抽取（纯函数，单测重点） |
| `src/components/SlideCanvas.vue` | 唯一渲染器：数据 → DOM |
| `src/styles/slide.css` | 槽位/排版/主题变量消费 |
