# ADR-0018 配置分层：`defaults` / `themeConfig` / `canvasWidth` / 页级字段

- 状态：已采纳
- 日期：2026-11-28
- 关联：ADR-0016、调研文档 §3.2

## 背景

原配置只有 9 个字段（title/author/theme/aspectRatio/paginate/transition/...）。
对照 Slidev 的 headmatter 后，发现四个**成本极低但价值很高**的机制被漏掉了。

## 决策

### 1. `defaults:`——全 deck 的页级默认值

```yaml
---
theme: midnight
defaults:
  layout: default
  transition: fade
  animate: fade-up
---
```

作用于所有页的**页级指令初始值**（优先级见 ADR-0016）。等价于"每页都写了这段，但没有真的写"。

### 2. `themeConfig:`——主题参数 → CSS 变量

```yaml
---
theme: aurora
themeConfig:
  accent: '#f472b6'
  radius: 20px
---
```

运行时注入为 `--theme-accent` / `--theme-radius`，主题 CSS 直接 `var(--theme-accent, 默认值)` 消费。
好处：改主题细节不需要写一行 CSS，也不需要重新构建主题包。

### 3. `canvasWidth` + `aspectRatio`

原方案只有比例，固定 1280 宽。改为：

```yaml
canvasWidth: 1280      # 逻辑宽度
aspectRatio: 16/9      # 由比例推导高度
```

高度 = `canvasWidth / ratio`。这决定**字号密度**：内容多的 deck 可以调成 1600 宽再靠缩放适配。

### 4. 页级新增字段

| 字段 | 类型 | 作用 |
|---|---|---|
| `title` | string | 覆盖结构树/大纲里的标题（不影响正文） |
| `hide` | boolean | 跳过该页（不渲染、不计数） |
| `zoom` | number | 本页内容整体缩放，用于密集内容 |
| `image` | string | `image-*` 布局的图源 |
| `backgroundSize` | string | 背景/图片填充方式，默认 `cover` |
| `header` | string | 页眉（继承型） |

### 5. 自定义指令注册表

借鉴 Marpit 的 `customDirectives`：内部维护

```ts
type DirectiveHandler = (value: unknown) => Partial<SlideDirectives> | null
registerDirective('accent', handler)   // 用户可在 deck.config.json 里写 enableDirectives
```

阶段一不开放给用户，但**先留出注册表结构**，避免以后把解析逻辑写死。

## 优先级总表

```
内置默认值
  < headmatter（全局）
  < headmatter.defaults（页级默认）
  < 继承链（ADR-0016）
  < 本页指令
  < 本页 spot 指令（_ 前缀）
  < UI 设置面板覆盖
```

> 设置面板是**临时预览**，不写回文件；界面上标注"来自文件 / 来自面板"。

## 备选方案

| 方案 | 优点 | 否决理由 |
|---|---|---|
| **加 4 个机制（采纳）** | 每个约 20 行；解决大量真实痛点 | 配置面变大 → 用"未知键给出可用键列表"的提示兜住 |
| 保持极简 | 好解释 | `defaults` 缺失导致每页重复；`themeConfig` 缺失导致只能改 CSS 源码 |
| 学 Slidev 全量字段 | 最兼容 | 其中 `monaco` `twoslash` `pwa` 等与纯前端定位无关，收录反而误导 |

## 后果

- 收益：配置表达力接近专业工具，且不引入构建依赖。
- 代价：需要一份权威的字段表（已写入 `02-design/01-authoring-syntax.md`）。

## 复评条件

- 若字段数超过 30，改为分组（`layout.*` / `motion.*` / `media.*`）以避免扁平命名冲突。
