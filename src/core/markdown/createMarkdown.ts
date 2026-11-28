import MarkdownIt from 'markdown-it'
import type { MarkdownIt as MarkdownItInstance } from 'markdown-it'
import { escapeAttr, escapeHtml } from '../escape'
import { containerPlugin, taskListPlugin } from './containers'
import { mathPlugin } from './math'

export type HighlightFn = (code: string, lang: string) => string | null

export interface CreateMarkdownOptions {
  highlight?: HighlightFn
}

export function createMarkdown(options: CreateMarkdownOptions = {}): MarkdownItInstance {
  const md = new MarkdownIt({
    html: true,
    linkify: false,
    typographer: false,
    breaks: false,
  })

  md.use(containerPlugin)
  md.use(mathPlugin)
  md.use(taskListPlugin)

  md.renderer.rules.fence = (tokens, index) => {
    const token = tokens[index]
    const info = token.info.trim()
    const lang = info.split(/\s+/)[0] ?? ''

    if (lang === 'mermaid') {
      return `<div class="mermaid-block"><pre class="mermaid-src">${escapeHtml(token.content)}</pre></div>\n`
    }

    if (lang && options.highlight) {
      const highlighted = options.highlight(token.content, lang)
      if (highlighted) return highlighted
    }

    const langClass = lang ? ` class="language-${escapeAttr(lang)}"` : ''
    return `<pre class="code-plain"><code${langClass}>${escapeHtml(token.content)}</code></pre>\n`
  }

  return md
}
