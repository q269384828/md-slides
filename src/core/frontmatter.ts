import { parse as parseYaml } from 'yaml'
import { createDiagnostic, type Diagnostic } from './diagnostics'

export interface FrontmatterResult {
  found: boolean
  unclosed: boolean
  data: Record<string, unknown>
  raw: string
  /** 1-based */
  startLine: number
  /** 1-based，闭合 `---` 所在行 */
  endLine: number
  diagnostics: Diagnostic[]
}

const EMPTY: FrontmatterResult = {
  found: false,
  unclosed: false,
  data: {},
  raw: '',
  startLine: 0,
  endLine: 0,
  diagnostics: [],
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * 只认"文件最开头"的 frontmatter。
 * 单页元数据走 HTML 注释，避免与分页符 `---` 产生歧义（见 ADR-0004）。
 */
export function readFrontmatter(lines: string[]): FrontmatterResult {
  if (lines.length === 0 || lines[0].trim() !== '---') return EMPTY

  let closeIndex = -1
  for (let i = 1; i < lines.length; i += 1) {
    if (lines[i].trim() === '---') {
      closeIndex = i
      break
    }
  }

  if (closeIndex === -1) {
    return {
      ...EMPTY,
      found: true,
      unclosed: true,
      diagnostics: [
        createDiagnostic(
          'error',
          'frontmatter/unclosed',
          '文件头 frontmatter 缺少闭合的 `---`，已按普通正文处理',
          { line: 1 },
        ),
      ],
    }
  }

  const body = lines.slice(1, closeIndex).join('\n')
  let data: Record<string, unknown> = {}
  const diagnostics: Diagnostic[] = []

  try {
    const parsed = parseYaml(body)
    if (isRecord(parsed)) {
      data = parsed
    } else if (parsed !== null && parsed !== undefined) {
      diagnostics.push(
        createDiagnostic(
          'warning',
          'frontmatter/not-mapping',
          'frontmatter 必须是键值映射（key: value），已忽略其内容',
          { line: 1 },
        ),
      )
    }
  } catch (error) {
    diagnostics.push(
      createDiagnostic(
        'error',
        'frontmatter/invalid-yaml',
        `frontmatter YAML 解析失败：${error instanceof Error ? error.message : String(error)}`,
        { line: 2 },
      ),
    )
  }

  return {
    found: true,
    unclosed: false,
    data,
    raw: lines.slice(0, closeIndex + 1).join('\n'),
    startLine: 1,
    endLine: closeIndex + 1,
    diagnostics,
  }
}
