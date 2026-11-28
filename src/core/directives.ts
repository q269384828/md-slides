import { parse as parseYaml } from 'yaml'
import { createDiagnostic, type Diagnostic } from './diagnostics'
import { normalizeDirective } from './directive-values'

export interface ParsedDirectives {
  /** 含至少一个已知键才视为指令块，避免误吞普通注释 */
  matched: boolean
  values: Record<string, unknown>
  /** `_` 前缀的键（仅本页），已去掉下划线 */
  spotKeys: string[]
  diagnostics: Diagnostic[]
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * 解析页面开头的 `<!-- ... -->` 内的 YAML。
 * 与分页符完全解耦，因此不存在"这是分页还是 YAML 开始"的歧义（ADR-0004 / ADR-0019）。
 * `_key` 形式表示 spot（仅本页），其余键会向后级联（ADR-0016）。
 */
export function parseDirectiveComment(text: string, line: number): ParsedDirectives {
  const diagnostics: Diagnostic[] = []
  const values: Record<string, unknown> = {}
  const spotKeys: string[] = []

  let parsed: unknown
  try {
    parsed = parseYaml(text)
  } catch (error) {
    diagnostics.push(
      createDiagnostic(
        'warning',
        'directive/invalid-yaml',
        `页面指令 YAML 解析失败：${error instanceof Error ? error.message : String(error)}`,
        { line },
      ),
    )
    return { matched: false, values, spotKeys, diagnostics }
  }

  if (!isRecord(parsed)) return { matched: false, values, spotKeys, diagnostics }

  let known = 0
  for (const [rawKey, rawValue] of Object.entries(parsed)) {
    const spot = rawKey.startsWith('_')
    const key = spot ? rawKey.slice(1) : rawKey
    const normalized = normalizeDirective(key, rawValue)

    if (!normalized.ok) {
      diagnostics.push(
        createDiagnostic('warning', 'directive/invalid', normalized.message, { line }),
      )
      continue
    }

    known += 1
    values[normalized.key] = normalized.value
    if (spot) spotKeys.push(normalized.key)
  }

  if (known === 0) {
    return { matched: false, values: {}, spotKeys: [], diagnostics: [] }
  }

  return { matched: true, values, spotKeys, diagnostics }
}

const YAML_LIKE_RE = /^\s*[\w-]+\s*:\s*\S/

/**
 * 只在诊断层面提示：整页内容都长得像 `key: value`，通常是从 Slidev 迁移过来时
 * 把单页 frontmatter 直接贴进了正文。不做任何自动修正。
 */
export function looksLikeRawFrontmatter(raw: string): boolean {
  const lines = raw.split('\n').filter((line) => line.trim() !== '')
  if (lines.length === 0 || lines.length > 12) return false
  return lines.every((line) => YAML_LIKE_RE.test(line) || line.trim().startsWith('#'))
}
