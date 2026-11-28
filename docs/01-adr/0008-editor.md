# ADR-0008 编辑器：CodeMirror 6

- 状态：已采纳
- 日期：2026-11-28
- 关联：ADR-0011

## 背景

需要：Markdown 语法高亮、行号可选、大文档不卡、与 Vue 的响应式状态双向同步、体积可接受。

## 决策

**CodeMirror 6**，最小组合包：

```
@codemirror/state @codemirror/view @codemirror/language
@codemirror/lang-markdown @codemirror/commands @codemirror/search
```

- 单向数据流：`EditorView.updateListener` → 更新 `reactive.source`；外部改源码（加载示例/URL）→ `dispatch` 覆盖，用 `docChanged` 标志防循环。
- `history()` 提供撤销；`keymap.of([...defaultKeymap, ...historyKeymap, ...searchKeymap])`。
- 不引第三方主题包，写 20 行 `EditorView.theme()` 与整站配色统一。

## 备选方案

| 方案 | 优点 | 缺点 / 否决理由 |
|---|---|---|
| **CodeMirror 6（采纳）** | 模块化、体积可控（~120KB gzip）、移动端友好、可扩展 | 需要自己拼装扩展 |
| Monaco | VS Code 同款体验、Markdown 预览内置 | 体积 ~1MB+、Worker 配置与 Vite 集成繁琐、移动端体验差 |
| 原生 textarea | 零依赖、绝对稳 | 无高亮、无行号、无括号匹配，专业感不足 |
| Tiptap / ProseMirror 富文本 | 非技术用户友好 | 本项目"Markdown 即真相"，富文本会引入双向转换损耗 |

## 后果

- 收益：编辑体验接近专业工具，包体仍可控；主题完全可控。
- 代价：自维护扩展组合（约 60 行）。

## 复评条件

- 需要"所见即所得"模式时，另开富文本视图，但 Markdown 仍是唯一存储格式。
