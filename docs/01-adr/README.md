# 架构决策记录（ADR）索引

> 决策一旦定稿即**不可改写**，只允许追加"补充/取代"。新决策追加新编号，并在旧文件末尾标注 `Superseded by ADR-XXXX`。
> 审核时只看这张表即可掌握全局；细节点进对应文件。

| 编号 | 决策 | 状态 | 一句话理由 |
|---|---|---|---|
| [0001](./0001-stack-and-build.md) | Vue 3.5 + TS + Vite 7，SPA 单页 | 已定 | 需求是纯前端工具，无需 SSR/文件路由；Vue SFC 对"模板 + 主题 CSS"最省心 |
| [0002](./0002-lint-and-test.md) | oxlint 做唯一 linter（+ vue-tsc + vitest） | 已定 | 用户指定 oxlint；它快、零配置起步，TS 覆盖足够 |
| [0003](./0003-markdown-pipeline.md) | markdown-it 做解析内核 | 已定 | 同步 API 便于"按页增量编译"，插件生态成熟，体积远小于 unified |
| [0004](./0004-pagination-and-meta.md) | `---` 分页 + HTML 注释 YAML 存单页指令 | 已定 | 规避"分页符与 YAML 都是 `---`"的歧义；兼容 Marp/Slidev 书写习惯 |
| [0005](./0005-render-and-scale.md) | 自建 1280×720 画布 + `transform: scale()` | 已定 | 导出一致性最好，无框架黑盒；reveal.js 不适合"编译式"版式 |
| [0006](./0006-highlight-and-diagram.md) | Shiki 异步两遍渲染 + Mermaid 懒加载 | 已定 | 高亮质量最好；先 parse 收集语言再 await 装载，避免异步插件污染 |
| [0007](./0007-math.md) | KaTeX + 自写 markdown-it 插件 | 已定 | 避免引入不维护包；`$` 误判通过规则约束 + 单测兜底 |
| [0008](./0008-editor.md) | CodeMirror 6 | 已定 | 比 Monaco 小一个量级；移动端与触摸可用 |
| [0009](./0009-export.md) | 打印 PDF / pptxgenjs / html-to-image / 自拼 HTML | 已定 | 无后端前提下四条路径性价比最高；PPTX 明确是"结构化"而非像素级 |
| [0010](./0010-persistence-and-share.md) | localStorage 自动保存 + lz-string URL 分享 | 已定 | 零依赖后端即可满足"关掉再打开还在"；URL 可分享 |
| [0011](./0011-render-scheduling.md) | 60ms 防抖 + 按页内容哈希缓存（不用 Worker） | 已定 | 单页编译耗时 <2ms，Worker 通信成本反而更高；预留 Worker 接口 |
| [0012](./0012-ui-modes.md) | 三模式：编辑 / 预览 / 演示（无 router） | 已定 | 单文档工具不需要路由；URL hash 已用于分享，避免冲突 |
| [0013](./0013-scoped-phases.md) | **阶段化交付**：先做「文件+配置→编排→展示」 | 已定 | 先验证最易错的编排，编辑器/增量编译后置 |
| [0014](./0014-declarative-layout.md) | 布局用**数据**定义（grid + 槽位选择器） | 已定 | 用户可扩展、零构建、可单测；唯一渲染器保证一致（槽位写法见 ADR-0017） |
| [0015](./0015-motion.md) | 动效三级可配（转场/入场/分步）+ 无障碍降级 | 已定 | 零动画库；`prefers-reduced-motion` 强制关闭 |
| [0016](./0016-directive-cascade.md) | 指令**向后级联**，`_` 前缀表示仅本页 | 已定 | 抄 Marpit：`footer/class/paginate` 天然是"从这里开始都这样" |
| [0017](./0017-slot-syntax.md) | 槽位用 `::name::`，布局词汇对齐 Slidev | 已定 | 既有 deck 可直接迁移；`::` 槽位与 `:::` 容器正交 |
| [0018](./0018-config-layers.md) | 配置分层 + `defaults` / `themeConfig` / `canvasWidth` / 页级字段 | 已定 | 每个机制约 20 行，解决大量重复配置 |
| [0019](./0019-syntax-modes.md) | **只保留一套语法**（`md-slides`），不做兼容模式 | 已定 | Slidev 的启发式依赖构建期报错；浏览器里猜错无感知 |
| [0020](./0020-build-vs-adopt.md) | **自研而非直接用 Slidev/Marp** | 已定 | 核心差异是**浏览器运行时解析** + 布局数据化 + 判定可解释 |
| [0021](./0021-progressive-disclosure.md) | 渐进显示用 `::: steps` 与 `<!-- step -->` | 已定 | 抄 Slidev 的"计数器 + 类切换 + 先消费后翻页"，但语法保持纯 Markdown |
| [0022](./0022-unified-navigation.md) | 浏览与演示共用同一个导航状态机 | 已定 | 不做画布直接编辑，两模式的翻页/分步语义完全相同；两份实现已经走偏过一次 |

## 记录新决策的方法

1. 复制任一 ADR 作为模板，编号顺延。
2. 必须包含：**背景 → 决策 → 备选方案对比（含被否决理由）→ 后果（收益/代价）→ 复评条件**。
3. 更新本索引表格。
