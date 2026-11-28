import { createDiagnostic, type Diagnostic } from './diagnostics'
import { looksLikeRawFrontmatter, parseDirectiveComment } from './directives'
import { readFrontmatter } from './frontmatter'
import type { AutoSplitInfo, SeparatorInfo, SlideSegment, SplitResult } from './types'

const DASH_RE = /^-{3,}$/
const SLIDE_COMMENT_RE = /^<!--\s*slide\s*-->$/
const FENCE_OPEN_RE = /^(`{3,}|~{3,})/
const FENCE_CLOSE_RE = /^(`{3,}|~{3,})\s*$/
const HEADING_RE = /^(#{1,6})\s+(.+)$/

type Cut =
  | { kind: 'separator'; index: number }
  | { kind: 'heading'; index: number; auto: AutoSplitInfo }

export interface SplitOptions {
  /** 按标题级别自动分页；空数组表示关闭 */
  headingDivider?: number[]
}

/**
 * 把源文件切成若干页，并**记录每一个候选分页符的去向**，
 * 这样 UI 才能回答"这份 md 到底是怎么分页的"。
 */
export function splitDeck(source: string, options: SplitOptions = {}): SplitResult {
  const normalized = source.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
  const lines = normalized.split('\n')
  const diagnostics: Diagnostic[] = []
  const separators: SeparatorInfo[] = []
  const autoSplits: AutoSplitInfo[] = []
  const dividerLevels = new Set(options.headingDivider ?? [])

  const frontmatter = readFrontmatter(lines)
  diagnostics.push(...frontmatter.diagnostics)

  let scanFrom = 0
  if (frontmatter.found && !frontmatter.unclosed) {
    scanFrom = frontmatter.endLine
    for (let i = 0; i < frontmatter.endLine; i += 1) {
      if (DASH_RE.test(lines[i].trim())) {
        separators.push({
          line: i + 1,
          text: lines[i],
          kind: 'dash',
          used: false,
          reason: 'frontmatter',
        })
      }
    }
  }

  const cuts: Cut[] = []
  let fence: { char: string; length: number } | null = null
  let inComment = false
  let commentStart = 0

  for (let i = scanFrom; i < lines.length; i += 1) {
    const raw = lines[i]
    const line = raw.trim()

    if (fence) {
      const close = FENCE_CLOSE_RE.exec(line)
      if (close && close[1][0] === fence.char && close[1].length >= fence.length) {
        fence = null
      } else if (DASH_RE.test(line) || SLIDE_COMMENT_RE.test(line)) {
        separators.push({
          line: i + 1,
          text: raw,
          kind: DASH_RE.test(line) ? 'dash' : 'comment',
          used: false,
          reason: 'in-fence',
        })
      }
      continue
    }

    if (inComment) {
      if (line.includes('-->')) {
        inComment = false
      } else if (DASH_RE.test(line) || SLIDE_COMMENT_RE.test(line)) {
        separators.push({
          line: i + 1,
          text: raw,
          kind: DASH_RE.test(line) ? 'dash' : 'comment',
          used: false,
          reason: 'in-comment',
        })
      }
      continue
    }

    const fenceOpen = FENCE_OPEN_RE.exec(line)
    if (fenceOpen) {
      fence = { char: fenceOpen[1][0], length: fenceOpen[1].length }
      continue
    }

    if (line.startsWith('<!--') && line.includes('-->')) {
      if (SLIDE_COMMENT_RE.test(line)) {
        separators.push({ line: i + 1, text: raw, kind: 'comment', used: true })
        cuts.push({ kind: 'separator', index: i })
      }
      continue
    }

    if (line.startsWith('<!--') && !line.includes('-->')) {
      inComment = true
      commentStart = i + 1
      continue
    }

    if (DASH_RE.test(line)) {
      separators.push({ line: i + 1, text: raw, kind: 'dash', used: true })
      cuts.push({ kind: 'separator', index: i })

      const previous = i > 0 ? lines[i - 1].trim() : ''
      if (previous !== '' && !/^[-*+>#\d]/.test(previous)) {
        diagnostics.push(
          createDiagnostic(
            'info',
            'split/setext-hint',
            `第 ${i + 1} 行的 \`---\` 紧跟在文本行之后：标准 Markdown 会把它解析为 H2 下划线，本工具优先按分页处理。如需二级标题请用 \`##\``,
            { line: i + 1 },
          ),
        )
      }
      continue
    }

    if (dividerLevels.size > 0) {
      const heading = HEADING_RE.exec(line)
      if (heading && dividerLevels.has(heading[1].length)) {
        const auto: AutoSplitInfo = {
          line: i + 1,
          level: heading[1].length,
          text: heading[2].trim(),
        }
        autoSplits.push(auto)
        cuts.push({ kind: 'heading', index: i, auto })
      }
    }
  }

  if (inComment) {
    diagnostics.push(
      createDiagnostic(
        'warning',
        'split/unclosed-comment',
        `第 ${commentStart} 行开始的 HTML 注释没有闭合，其后的 \`---\` 不会被当作分页符`,
        { line: commentStart },
      ),
    )
  }
  if (fence) {
    diagnostics.push(
      createDiagnostic(
        'warning',
        'split/unclosed-fence',
        '代码块没有闭合（缺少结束的 ``` 或 ~~~），其后的 `---` 不会被当作分页符',
      ),
    )
  }

  interface Bound {
    start: number
    end: number
    auto?: AutoSplitInfo
  }

  const bounds: Bound[] = []
  let cursor = scanFrom
  let pendingAuto: AutoSplitInfo | undefined

  for (const cut of cuts) {
    bounds.push({ start: cursor, end: cut.index - 1, auto: pendingAuto })
    if (cut.kind === 'heading') {
      cursor = cut.index
      pendingAuto = cut.auto
    } else {
      cursor = cut.index + 1
      pendingAuto = undefined
    }
  }
  bounds.push({ start: cursor, end: lines.length - 1, auto: pendingAuto })

  const segments: SlideSegment[] = []

  for (const [boundIndex, bound] of bounds.entries()) {
    let from = bound.start
    let to = bound.end
    while (from <= to && lines[from].trim() === '') from += 1
    while (to >= from && lines[to].trim() === '') to -= 1

    if (from > to) {
      const isTrailing = boundIndex === bounds.length - 1
      if (bound.auto) continue
      if (boundIndex === 0 && bound.start === scanFrom) continue
      if (isTrailing) {
        const lastCut = cuts.toReversed().find((cut) => cut.kind === 'separator')
        if (lastCut) {
          const target = separators.find((item) => item.line === lastCut.index + 1 && item.used)
          if (target) target.reason = 'trailing'
          diagnostics.push(
            createDiagnostic(
              'info',
              'split/trailing-separator',
              `第 ${lastCut.index + 1} 行的分页符之后没有内容，已忽略该空页`,
              { line: lastCut.index + 1 },
            ),
          )
        }
      } else if (bounds.length > 1) {
        diagnostics.push(
          createDiagnostic(
            'warning',
            'split/empty-slide',
            `第 ${from + 1} 行附近存在一个空页，已跳过`,
            { line: from + 1 },
          ),
        )
      }
      continue
    }

    const blockStart = from + 1
    let contentFrom = from
    let rawDirectives: Record<string, unknown> = {}
    let spotKeys: string[] = []

    // 页首指令注释（必须是本页第一个非空块）
    if (lines[from].trim().startsWith('<!--')) {
      let closeIndex = -1
      for (let i = from; i <= to; i += 1) {
        if (lines[i].includes('-->')) {
          closeIndex = i
          break
        }
      }
      if (closeIndex !== -1) {
        const commentText = lines.slice(from, closeIndex + 1).join('\n')
        const inner = commentText.replace(/^\s*<!--/, '').replace(/-->\s*$/, '')
        const parsed = parseDirectiveComment(inner, from + 1)
        if (parsed.matched) {
          rawDirectives = parsed.values
          spotKeys = parsed.spotKeys
          diagnostics.push(...parsed.diagnostics)
          contentFrom = closeIndex + 1
        }
      }
    }

    let contentTo = to

    // 页末注释备注（Slidev 习惯：页内最后一个注释）
    const noteResult = extractTrailingNote(lines, contentFrom, contentTo)
    const trailingNote = noteResult.note
    if (trailingNote !== undefined) contentTo = noteResult.contentTo

    while (contentFrom <= contentTo && lines[contentFrom].trim() === '') contentFrom += 1
    while (contentTo >= contentFrom && lines[contentTo].trim() === '') contentTo -= 1

    const bodyLines = contentFrom <= contentTo ? lines.slice(contentFrom, contentTo + 1) : []
    const raw = bodyLines.join('\n')
    const firstLine = bodyLines.find((line) => line.trim() !== '')?.trim() ?? ''

    if (looksLikeRawFrontmatter(raw)) {
      diagnostics.push(
        createDiagnostic(
          'warning',
          'split/raw-frontmatter',
          `第 ${blockStart} 行起的这一页看起来是 YAML 配置而不是正文。单页指令请写在页面开头的 HTML 注释里（例如 \`<!-- layout: center -->\`）`,
          { line: blockStart },
        ),
      )
    }

    segments.push({
      number: segments.length + 1,
      startLine: blockStart,
      endLine: Math.max(blockStart, (bodyLines.length > 0 ? contentTo : from) + 1),
      contentLine: Math.max(blockStart, contentFrom + 1),
      fullRaw: lines.slice(from, Math.max(from, contentTo) + 1).join('\n'),
      raw,
      rawDirectives,
      spotKeys,
      autoSplit: bound.auto,
      firstLine,
      trailingNote,
    })
  }

  if (segments.length === 0 && normalized.trim() !== '') {
    diagnostics.push(createDiagnostic('warning', 'split/no-slides', '没有解析出任何幻灯片内容'))
  }

  return {
    frontmatter:
      frontmatter.found && !frontmatter.unclosed
        ? {
            raw: frontmatter.raw,
            startLine: frontmatter.startLine,
            endLine: frontmatter.endLine,
            data: frontmatter.data,
          }
        : null,
    segments,
    separators,
    autoSplits,
    totalLines: lines.length,
    diagnostics,
  }
}

function extractTrailingNote(
  lines: string[],
  from: number,
  to: number,
): { note?: string; contentTo: number } {
  if (from > to) return { contentTo: to }

  let closeIndex = -1
  for (let i = to; i >= from; i -= 1) {
    if (lines[i].includes('-->')) {
      closeIndex = i
      break
    }
  }
  if (closeIndex === -1) return { contentTo: to }

  for (let i = closeIndex + 1; i <= to; i += 1) {
    if (lines[i].trim() !== '') return { contentTo: to }
  }

  let openIndex = -1
  for (let i = closeIndex; i >= from; i -= 1) {
    if (lines[i].includes('<!--')) {
      openIndex = i
      break
    }
  }
  if (openIndex <= from) return { contentTo: to }
  // 只有"整行以 <!-- 开头"的块级注释才算备注；
  // 否则行内代码如 `<!-- step -->` 会被误吞（回归用例见 splitter.test.ts）
  if (!lines[openIndex].trim().startsWith('<!--')) return { contentTo: to }

  const text = lines
    .slice(openIndex, closeIndex + 1)
    .join('\n')
    .replace(/^\s*<!--/, '')
    .replace(/-->\s*$/, '')

  if (parseDirectiveComment(text, openIndex + 1).matched) return { contentTo: to }

  return { note: text.trim(), contentTo: openIndex - 1 }
}
