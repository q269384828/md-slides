# ADR-0003 Markdown 解析管线：markdown-it

- 状态：已采纳
- 日期：2026-11-28
- 关联：ADR-0004、ADR-0006、ADR-0007

## 背景

核心需求是"逐页增量编译"：用户敲一个字，只应重编译当前那一页，而不是整份文档。因此解析器的 **API 形态**（同步/异步、是否易拿到 AST）比"插件数量"更关键。

## 决策

采用 **markdown-it 14**，并自建一条两遍渲染管线：

```ts
// 第一遍：同步 parse，拿到 token，收集代码块语言
const env = { slide, warn };
const tokens = md.parse(src, env);
const langs = tokens.filter(t => t.type === 'fence').map(t => t.info.trim().split(/\s+/)[0]);

// 装载缺失的语言包（网络/IO 异步只发生在这一层）
await ensureLangs(langs);

// 第二遍：同步 render，highlight 回调此时可同步使用 Shiki
const html = md.renderer.render(tokens, md.options, env);
```

启用插件：`table`、`strikethrough`、`task-lists`(自写) / `footnote`(可选)、`markdown-it-container`（`notes` / `left` / `right` / callout）、自写 KaTeX 插件。

## 备选方案

| 方案 | 优点 | 否决理由 |
|---|---|---|
| **markdown-it（采纳）** | `parse` / `renderer.render` 可分离 → 天然两遍渲染；同步、无 Promise 传染；插件如 container/attrs 成熟；体积 ~30KB | 扩展性略逊于 AST-first 方案 |
| remark / unified | AST 最规范，`remark-*` 生态强 | 全链路 async，逐页缓存时无法"先同步 parse 再按需 await"；包体与插件树更重；html→AST→html 往返损耗 |
| marked | 极简极快 | 扩展点少，容器/属性支持弱，长内容细节坑多 |
| @slidev/parser / Marp Core | 开箱即用 | 直接变成"给 Slidev/Marp 做壳"，核心竞争力（编译与版式控制）不在自己手里 |

**YAML 解析**：用 `yaml` 包，不用 `gray-matter`。原因：`gray-matter` 依赖 Node 的 `Buffer`，浏览器端需要 polyfill。

## 后果

- 收益：单页编译路径短；异步（加载语言/字体）与同步（渲染）边界清晰。
- 代价：需要自己维护 token 级细节（如任务列表、脚注），用插件补齐。

## 复评条件

- 若需要"结构化 AST 编辑"（如大纲拖拽重排），考虑引入 remark 作为**辅助**分析层，渲染仍走 markdown-it。
