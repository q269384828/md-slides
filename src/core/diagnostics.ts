/** 严重级别：error 会导致该页降级渲染；warning 提示作者；info 为纯说明。 */
export type DiagnosticLevel = 'error' | 'warning' | 'info'

export interface Diagnostic {
  level: DiagnosticLevel
  /** 稳定的机器可读标识，便于测试与文档化 */
  code: string
  message: string
  /** 1-based 行号（源文件） */
  line?: number
  /** 1-based 页号 */
  slide?: number
}

export function createDiagnostic(
  level: DiagnosticLevel,
  code: string,
  message: string,
  extra: { line?: number; slide?: number } = {},
): Diagnostic {
  return { level, code, message, ...extra }
}

export function sortDiagnostics(list: Diagnostic[]): Diagnostic[] {
  const rank: Record<DiagnosticLevel, number> = { error: 0, warning: 1, info: 2 }
  return list.toSorted((a, b) => {
    if ((a.slide ?? 0) !== (b.slide ?? 0)) return (a.slide ?? 0) - (b.slide ?? 0)
    if (rank[a.level] !== rank[b.level]) return rank[a.level] - rank[b.level]
    return (a.line ?? 0) - (b.line ?? 0)
  })
}

export function countByLevel(list: Diagnostic[]): Record<DiagnosticLevel, number> {
  const result: Record<DiagnosticLevel, number> = { error: 0, warning: 0, info: 0 }
  for (const item of list) result[item.level] += 1
  return result
}
