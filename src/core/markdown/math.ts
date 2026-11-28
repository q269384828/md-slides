import { renderToString } from 'katex'
import type { MarkdownIt } from 'markdown-it'
import { escapeAttr, escapeHtml } from '../escape'

function renderMath(source: string, display: boolean): string {
  try {
    const html = renderToString(source, {
      displayMode: display,
      throwOnError: false,
      strict: false,
      trust: false,
      output: 'html',
    })
    return display
      ? `<div class="math math--block">${html}</div>`
      : `<span class="math math--inline">${html}</span>`
  } catch (error) {
    return `<code class="math-error" title="${escapeAttr(String(error))}">${escapeHtml(source)}</code>`
  }
}

function mathInline(state: any, silent: boolean): boolean {
  if (silent) return false

  const start = state.pos
  const src: string = state.src
  if (src.charCodeAt(start) !== 0x24) return false

  let cursor = start + 1
  if (cursor >= src.length) return false
  if (/\s/.test(src[cursor])) return false

  let close = -1
  while (cursor < src.length) {
    const index = src.indexOf('$', cursor)
    if (index < 0) return false
    if (src[index - 1] === '\\') {
      cursor = index + 1
      continue
    }
    // 闭合符前不能是空白 —— 这条规则让 "$5 和 $10" 不会被当成公式
    if (/\s/.test(src[index - 1])) return false
    const next = src[index + 1]
    if (next && /[0-9]/.test(next)) return false
    if (src.slice(start + 1, index).includes('\n')) return false
    close = index
    break
  }

  if (close < 0) return false
  const content = src.slice(start + 1, close)
  if (content.trim() === '') return false

  const token = state.push('math_inline', 'math', 0)
  token.markup = '$'
  token.content = content
  state.pos = close + 1
  return true
}

function mathBlock(state: any, startLine: number, endLine: number, silent: boolean): boolean {
  if (silent) return false

  const src: string = state.src
  const start = state.bMarks[startLine] + state.tShift[startLine]
  if (start + 2 > state.eMarks[startLine]) return false
  if (src.slice(start, start + 2) !== '$$') return false

  const firstLineEnd = state.eMarks[startLine]
  const restOfFirstLine = src.slice(start + 2, firstLineEnd)
  const inlineClose = restOfFirstLine.indexOf('$$')

  if (inlineClose >= 0) {
    const token = state.push('math_block', 'math', 0)
    token.block = true
    token.markup = '$$'
    token.content = restOfFirstLine.slice(0, inlineClose).trim()
    token.map = [startLine, startLine + 1]
    state.line = startLine + 1
    return true
  }

  let closingLine = -1
  for (let line = startLine + 1; line < endLine; line += 1) {
    const lineStart = state.bMarks[line] + state.tShift[line]
    const lineEnd = state.eMarks[line]
    if (src.slice(lineStart, lineEnd).trim() === '$$') {
      closingLine = line
      break
    }
  }

  if (closingLine < 0) return false

  const contentEnd = state.bMarks[closingLine] + state.tShift[closingLine]
  const token = state.push('math_block', 'math', 0)
  token.block = true
  token.markup = '$$'
  token.content = src.slice(start + 2, contentEnd).trim()
  token.map = [startLine, closingLine + 1]
  state.line = closingLine + 1
  return true
}

/** KaTeX 插件：`$...$` 行内，`$$...$$` 块级。规则见 ADR-0007。 */
export function mathPlugin(md: MarkdownIt): void {
  md.inline.ruler.after('escape', 'math_inline', mathInline)
  md.block.ruler.before('fence', 'math_block', mathBlock, {
    alt: ['paragraph', 'reference', 'blockquote', 'list'],
  })
  md.renderer.rules.math_inline = (tokens: any[], index: number) =>
    renderMath(tokens[index].content, false)
  md.renderer.rules.math_block = (tokens: any[], index: number) =>
    renderMath(tokens[index].content, true)
}
