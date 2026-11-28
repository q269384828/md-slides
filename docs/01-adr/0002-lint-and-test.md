# ADR-0002 代码质量：oxlint + vue-tsc + vitest

- 状态：已采纳
- 日期：2026-11-28
- 关联：ADR-0001

## 背景

用户明确要求使用 **oxlint**。需要回答：它和格式化、类型检查、测试如何配合，避免工具链互相打架。

## 决策

| 职责 | 工具 | 命令 |
|---|---|---|
| 静态规则检查 | **oxlint** | `pnpm lint` |
| 类型检查 | vue-tsc | `pnpm typecheck` |
| 单元测试 | vitest | `pnpm test` |
| 格式化 | 暂不引入独立 formatter | — |

`oxlint` 使用 Rust 实现，配置写在 `.oxlintrc.json`，开启 `correctness`（error）+ 少量 `suspicious`/`perf` 规则，**不为风格争论**（缩进/引号交给编辑器统一，仓库用 `.editorconfig` 约束）。

## 备选方案

| 方案 | 优点 | 否决理由 |
|---|---|---|
| **oxlint（采纳）** | 快 20~50 倍；零依赖；与 tsconfig 协同 | 规则集不如 ESLint 全（尤其 Vue 模板规则），需接受 |
| ESLint 9 flat + typescript-eslint + eslint-plugin-vue | 规则最全，模板也能查 | 启动慢、依赖多、配置维护成本高；用户已指定 oxlint |
| Biome | 一套搞定 lint + format，也很快 | 与"用户指定 oxlint"冲突；Vue SFC 支持有限 |
| ESLint + Prettier | 最主流 | 两套配置、格式与规则常打架 |

**关于 `.vue` 文件**：oxlint 对 Vue SFC 的支持仍在演进。策略是——
1. 所有业务逻辑尽量下沉到 `src/core/*.ts` 与 `src/composables/*.ts`（被 oxlint 完整覆盖）；
2. `.vue` 里的 `<script>` 逻辑保持薄；
3. 类型与模板正确性由 `vue-tsc` 兜底。
若 oxlint 当前版本支持 `.vue`，则直接纳入扫描（安装后实测确认，结论回写本节）。

## 后果

- 收益：`pnpm lint` 秒级返回，CI 便宜；依赖树干净。
- 代价：模板层缺少 lint 规则保护，依赖类型检查与 code review。

## 复评条件

- 若 oxlint 长期不支持 Vue 模板关键规则、且项目进入多人协作，则追加 ESLint 作为"仅模板"的第二道门。
