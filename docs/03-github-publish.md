# 发布到 GitHub

> 目标仓库：`https://github.com/q269384828/md-slides`
> 本机已具备：git 2.45.2、gh 2.106.0（已登录 `q269384828`，scopes: repo / workflow / gist）

## 1. 本地仓库

```powershell
cd F:\code\my-github\md-slides
git init -b main
git add -A
git commit -m "feat: markdown to slides compiler"
```

## 2. 建远端并推送

```powershell
gh repo create md-slides --public --source . --remote origin --push `
  --description "Markdown 实时编译为幻灯片的前端工具（Vue3 + TS + oxlint）"
```

> 若仓库已存在则改用：
> `git remote add origin https://github.com/q269384828/md-slides.git && git push -u origin main`

## 3. 远端设置（可选但建议）

| 项 | 值 |
|---|---|
| Description | Markdown → Slides，纯前端实时编译，可导出 PDF/PPTX/PNG/HTML |
| Topics | `markdown` `slides` `presentation` `vue3` `typescript` `vite` `oxlint` |
| License | MIT |
| Default branch | `main` |

```powershell
gh repo edit --add-topic markdown,slides,presentation,vue3,typescript,vite,oxlint
```

## 4. GitHub Pages（可选）

若希望 `https://q269384828.github.io/md-slides/` 直接可用：

1. `vite.config.ts` 设置 `base: './'`（相对路径，兼容仓库子路径与本地双击）；
2. 推送 `dist` 到 `gh-pages` 分支，或在 Actions 中构建；
3. `gh api -X POST repos/q269384828/md-slides/pages -f 'source[branch]=gh-pages'`。

v1 先只准备 `base: './'` 与构建脚本，Pages 流程写入 README，不自动创建（避免未经确认就产生公开站点）。

### 4.1 发布 `dist` 到 `gh-pages`（手动，可重复）

`dist` 在 `.gitignore` 里，因此用**临时 worktree**把构建产物推进 `gh-pages`，不污染 `main`：

```powershell
npm run build
$tmp = 'F:\code\my-github\md-slides-ghp'
git worktree add -f $tmp gh-pages
Get-ChildItem $tmp -Force | Where-Object { $_.Name -ne '.git' } | Remove-Item -Recurse -Force
Copy-Item '.\dist\*' $tmp -Recurse -Force
cd $tmp; git add -A
git -c http.proxy=http://127.0.0.1:10090 commit -m 'deploy: gh-pages build'
git -c http.proxy=http://127.0.0.1:10090 push origin gh-pages
cd F:\code\my-github\md-slides; git worktree remove --force $tmp
```

`.nojekyll` 放在 `public/`，每次构建自动进 `dist`（否则 Jekyll 会忽略下划线开头的资源目录）。

## 5. 分支与提交约定

- 主干 `main` 保持可构建；
- 提交信息：`feat: / fix: / docs: / chore: / test: / refactor:`
- 每次提交包含 `Co-authored-by` 尾注（按工作区规则）。

## 6. 实际执行记录（2026-11-28）

| 步骤 | 结果 |
|---|---|
| `gh repo create md-slides --private` | ✅ 成功（`https://github.com/q269384828/md-slides`） |
| `git push`（直连） | ❌ `Recv failure: Connection was reset` |
| `git push`（经 `127.0.0.1:10090`） | ✅ 成功，`main` 已跟踪 `origin/main` |
| topics | ✅ `markdown,slides,presentation,vue3,typescript,vite,oxlint` |
| 构建 → `gh-pages` | ✅ 200 个文件已推送（含 `.nojekyll`） |
| 启用 Pages（API） | ⚠️ 私有仓库被拒（`HTTP 422`，Free 计划限制） |
| 仓库转 public + 启用 Pages | ✅ 构建完成，<https://q269384828.github.io/md-slides/> 已实测可访问 |

**关于推送失败**：本机 `.gitconfig` 里 `http.proxy` 被注释掉了，直连 GitHub 会被重置；
实际是用 `git -c http.proxy=http://127.0.0.1:10090 -c https.proxy=http://127.0.0.1:10090 push` 通过的。
若要长期生效，取消 `.gitconfig` 里那行注释即可（未擅自改动全局配置）。

**关于 Pages**：GitHub Free 不支持**私有仓库**的 Pages。最终采纳「转 public + 启用 Pages」：
`gh repo edit --visibility public --accept-visibility-change-consequences` →
`gh api -X POST repos/q269384828/md-slides/pages -f 'source[branch]=gh-pages' -f 'source[path]=/'`。
构建约 20 秒完成，站点为 <https://q269384828.github.io/md-slides/>（`base: './'` 保证子路径可用）。

> 若将来改回私有仓库，Pages 会随之下线；`gh-pages` 分支始终保持独立，可随时重新启用。

## 7. 回滚

```powershell
gh repo delete md-slides --yes      # 删除远端仓库（慎用）
git reset --hard <sha>              # 本地回退
```
