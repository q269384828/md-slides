# ADR-0015 动效：三级可配 + 无障碍兜底

- 状态：已采纳
- 日期：2026-11-28
- 关联：ADR-0012

## 背景

"动画能不能配"需要明确边界：哪些动、在哪一层配、默认是什么、会不会影响导出。

## 决策

| 层级 | 配置项 | 取值 | 归属 |
|---|---|---|---|
| 页面转场 | `transition` / `transitionDuration` | `none`·`fade`·`slide`·`zoom`，默认 `fade` / 300ms | 全局可被单页覆盖 |
| 内容入场 | `animate` / `animateDelay` | `none`·`fade`·`fade-up`·`fade-left`，默认 `fade-up` / 60ms 递增 | 全局可被单页覆盖 |
| 分步显示 | `fragment` | `none`·`manual`，默认 `none` | 全局 |

实现约束：
1. 全部用 CSS `@keyframes` + Vue `<Transition>`，不引动画库。
2. 方向感知（前进/后退）通过 CSS 变量 `--dir` 控制。
3. **`prefers-reduced-motion: reduce` 时强制降级为 `none`**。
4. **导出静态文件（PDF/PNG/HTML）不包含转场动画**，只保留最终态；HTML 导出内含可选的最小翻页脚本。
5. 动画时长上限硬编码 800ms，超过的配置值被截断并告警（防止"重要演讲被特效拖慢"）。

## 备选方案

| 方案 | 优点 | 缺点 / 否决理由 |
|---|---|---|
| **CSS + Vue Transition（采纳）** | 零依赖、可控、易降级 | 复杂编排（时间轴）表达力有限 |
| GSAP / Motion One | 时间轴强大 | 幻灯片是"翻页"而非"叙事动画"，收益低、体积高 |
| Web Animations API | 精确控制 | 手写成本高于 CSS |
| 不提供动画 | 最稳 | 演示观感明显下降 |
| 支持任意 CSS 动画注入 | 最灵活 | 用户配置可执行任意 CSS，风险与不可预测性高 |

## 后果

- 收益：动效可配但不喧宾夺主；无障碍与导出一致性有保证。
- 代价：不支持时间轴式复杂动画（列为非目标）。

## 复评条件

- 若需要"逐元素自定义时序"，评估把 `animate` 扩展为 `steps: [{ at, selector, effect }]`，仍不用动画库。
