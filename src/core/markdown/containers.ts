import type { MarkdownIt } from 'markdown-it'
import markerContainer from 'markdown-it-container'
import { escapeHtml } from '../escape'

const CONTAINERS = ['notes', 'left', 'right', 'media', 'side', 'steps', 'tip', 'warn', 'info'] as const

/**
 * 容器统一渲染成 `.md-block`，具体样式由 CSS 决定。
 * 注意：left/right/media 的内容会被布局抽取器取走，容器外壳不会出现在页面上。
 */
export function containerPlugin(md: MarkdownIt): void {
  for (const name of CONTAINERS) {
    md.use(markerContainer, name, {
      // 必须使用默认的 validate（首词匹配容器名），否则第一个注册的容器会吃掉所有 `:::`
      render(tokens: any[], index: number) {
        const token = tokens[index]
        if (token.nesting === 1) {
          const info = String(token.info ?? '').trim()
          const title = info.startsWith(name) ? info.slice(name.length).trim() : info
          const titleHtml = title ? `<p class="md-block__title">${escapeHtml(title)}</p>` : ''
          return `<div class="md-block md-block--${name}">${titleHtml}\n`
        }
        return '</div>\n'
      },
    })
  }
}

const TASK_RE = /^\[([ xX])\]\s+/

/** GitHub 风格任务列表：`- [ ] 待办` / `- [x] 已完成` */
export function taskListPlugin(md: MarkdownIt): void {
  md.core.ruler.after('inline', 'task_lists', (state: any) => {
    const tokens = state.tokens
    for (let index = 0; index < tokens.length; index += 1) {
      const token = tokens[index]
      if (token.type !== 'inline' || !Array.isArray(token.children)) continue
      if (index < 2 || tokens[index - 1].type !== 'paragraph_open') continue

      const match = TASK_RE.exec(token.content)
      if (!match) continue

      const first = token.children[0]
      if (!first || first.type !== 'text') continue

      const checked = match[1].toLowerCase() === 'x'
      first.content = first.content.replace(TASK_RE, '')
      token.content = token.content.replace(TASK_RE, '')

      const checkbox = new state.Token('html_inline', '', 0)
      checkbox.content = `<span class="task-checkbox${checked ? ' is-checked' : ''}" aria-hidden="true"></span>`
      token.children.unshift(checkbox)
    }
  })
}
