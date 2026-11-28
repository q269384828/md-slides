# ADR-0005 渲染与缩放：自建画布

- 状态：已采纳
- 日期：2026-11-28
- 关联：ADR-0001、ADR-0009

## 背景

要保证「编辑预览 = 演示现场 = 导出 PDF」三者像素级一致。若布局随视口自适应（到处都是 `%` / `flex-wrap`），三处必然错位。

## 决策

**固定逻辑分辨率画布 + 整体缩放：**

```
.slide-canvas { width: 1280px; height: 720px; }   /* 逻辑尺寸，内部一切用 px/rem */
.slide-stage  { transform: scale(var(--scale)); transform-origin: top left; }
```

- `--scale = min(containerW / 1280, containerH / 720)`，由 `ResizeObserver` 计算 → 任何屏幕都是同构图。
- 字号全部基于 `A4` 思维设计（正文 28px、H1 56px…），缩放到 4K 时依然锐利（矢量 + 字体）。
- `aspectRatio` 可配（16:9 / 4:3 / 16:10），只改逻辑尺寸，缩放公式不变。
- 溢出检测：`scrollHeight > clientHeight` 时在缩略图与工具栏给出警示，可配 `fit: shrink` 自动降字号。

## 备选方案

| 方案 | 优点 | 缺点 / 否决理由 |
|---|---|---|
| **自建画布 + transform（采纳）** | 三端一致；完全掌控；无黑盒；导出简单 | 需自己写布局、翻页、过渡 |
| reveal.js | 开箱有过渡/分页/演讲者视图 | 定位是"HTML 演示框架"，版式靠用户写 CSS；固定画布与缩放要绕；主题体系与本项目冲突；体积大 |
| Slidev | 功能最全（Vue 组件、图表、录制） | 它就是完整竞品，等于不做；其内部用 Vite 开发服务器，构建产物重 |
| Marp（`@marp-team/marp-core`） | 标准 Markdown 幻灯语法，PDF 好 | 版式能力受限于其主题 CSS，PPTX 无解；定制需要写 Marp 主题 |
| 纯 CSS `zoom` | 一行搞定 | 非标准历史包袱（Firefox 曾不支持）；影响布局计算，`getBoundingClientRect` 返回值有坑 |
| CSS 容器查询 + `cqw` | 无 transform，文字可重排 | 打印/导出时容器尺寸不可控；并非"等比缩放"，与一致性格格不入 |

## 后果

- 收益：所见即所得可被数学保证；截图/打印/演示三条路径共用同一 DOM 与 CSS。
- 代价：内容超出画布不会自动"变长"，必须靠布局与 `fit` 指令解决（这也是 PPT 的真实行为）。

## 复评条件

- 若需要"网页式长文滚动"作为附加视图，另开 `document` 模式，但不改变画布主路径。
