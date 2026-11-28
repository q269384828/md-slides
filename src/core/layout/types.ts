/**
 * 布局是**数据**而不是组件：一张 CSS Grid 骨架 + 一组"从 Markdown 里取什么"的选择器。
 * 详见 docs/02-design/03-layout-system.md 与 ADR-0014 / ADR-0017。
 */

export type ContentSelector =
  | { kind: 'title' }
  | { kind: 'heading'; level: 1 | 2 | 3 }
  /** `::name::` 切出来的具名槽位；`default` 表示第一个标记之前的内容 */
  | { kind: 'slot'; name: string }
  | { kind: 'container'; name: string }
  | { kind: 'image' }
  | { kind: 'list' }
  | { kind: 'quote' }
  | { kind: 'meta'; key: 'author' | 'subtitle' | 'date' | 'image' }
  | { kind: 'body' }

export interface SlotDefinition {
  key: string
  /** 对应 grid-template-areas 中的区域名 */
  area: string
  select: ContentSelector | ContentSelector[]
  empty?: 'skip' | 'reserve'
  align?: 'start' | 'center' | 'end'
}

export interface LayoutGrid {
  columns: string
  rows: string
  /** 行字符串数组，如 ['"title title"', '"left right"'] */
  areas: string[]
  gap?: string
}

export interface LayoutFallback {
  /** 这些槽位若为空，则把未被消费的内容块平均分配进去 */
  distribute: string[]
}

export interface LayoutDefinition {
  name: string
  label: string
  description?: string
  grid: LayoutGrid
  /** 画布内边距，默认 72px 80px */
  padding?: string
  /** 整块内容在画布中的纵向对齐 */
  contentAlign?: 'start' | 'center'
  textAlign?: 'left' | 'center'
  slots: SlotDefinition[]
  fallback?: LayoutFallback
  overflow?: 'clip' | 'shrink'
}

const AREA_NAME_RE = /[A-Za-z0-9_-]+/g

export function gridAreaNames(rows: string[]): Set<string> {
  const names = new Set<string>()
  for (const row of rows) {
    for (const match of row.matchAll(AREA_NAME_RE)) names.add(match[0])
  }
  return names
}

/** 返回问题列表；空数组代表布局定义合法 */
export function validateLayout(definition: LayoutDefinition): string[] {
  const issues: string[] = []
  if (!definition.name) issues.push('缺少 name')
  if (!definition.grid?.rows || !definition.grid?.columns) issues.push('缺少 grid.rows / grid.columns')
  const rows = definition.grid?.areas ?? []
  if (rows.length === 0) issues.push('缺少 grid.areas')

  const areaNames = gridAreaNames(rows)
  const keys = new Set<string>()
  let bodyCount = 0

  for (const slot of definition.slots ?? []) {
    if (keys.has(slot.key)) issues.push(`槽位 key 重复：${slot.key}`)
    keys.add(slot.key)
    if (!areaNames.has(slot.area)) {
      issues.push(
        `槽位 "${slot.key}" 的 area "${slot.area}" 不在 grid.areas 中（可用：${[...areaNames].join(', ')}）`,
      )
    }
    const selectors = Array.isArray(slot.select) ? slot.select : [slot.select]
    bodyCount += selectors.filter((selector) => selector.kind === 'body').length
  }

  if (bodyCount > 1) issues.push('`body` 选择器最多只能出现一次')

  for (const target of definition.fallback?.distribute ?? []) {
    if (!keys.has(target)) issues.push(`fallback 目标槽位不存在：${target}`)
  }

  return issues
}

export function isLayoutDefinition(value: unknown): value is LayoutDefinition {
  if (typeof value !== 'object' || value === null) return false
  const candidate = value as Partial<LayoutDefinition>
  return (
    typeof candidate.name === 'string' &&
    typeof candidate.grid === 'object' &&
    Array.isArray(candidate.slots)
  )
}
