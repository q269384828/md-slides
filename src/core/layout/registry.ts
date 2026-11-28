import { createDiagnostic, type Diagnostic } from '../diagnostics'
import { BUILTIN_LAYOUTS } from './builtin'
import { isLayoutDefinition, validateLayout, type LayoutDefinition } from './types'

export interface LayoutRegistry {
  get(name: string): LayoutDefinition
  has(name: string): boolean
  list(): LayoutDefinition[]
}

export interface BuildRegistryResult {
  registry: LayoutRegistry
  diagnostics: Diagnostic[]
}

/**
 * 合并内置布局与用户自定义布局（同名覆盖）。
 * 非法定义被跳过并记诊断，绝不因用户配置错误导致整份文档无法渲染。
 */
export function buildLayoutRegistry(custom: unknown): BuildRegistryResult {
  const diagnostics: Diagnostic[] = []
  const table = new Map<string, LayoutDefinition>()

  for (const layout of BUILTIN_LAYOUTS) {
    const issues = validateLayout(layout)
    if (issues.length > 0) {
      diagnostics.push(
        createDiagnostic('error', 'layout/builtin-invalid', `内置布局 ${layout.name} 定义异常：${issues.join('；')}`),
      )
      continue
    }
    table.set(layout.name, layout)
  }

  if (Array.isArray(custom)) {
    for (const [index, item] of custom.entries()) {
      if (!isLayoutDefinition(item)) {
        diagnostics.push(
          createDiagnostic(
            'warning',
            'layout/invalid',
            `自定义布局第 ${index + 1} 项格式不正确（需要 name / grid / slots），已跳过`,
          ),
        )
        continue
      }
      const issues = validateLayout(item)
      if (issues.length > 0) {
        diagnostics.push(
          createDiagnostic(
            'warning',
            'layout/invalid',
            `自定义布局 "${item.name}" 定义有误，已跳过：${issues.join('；')}`,
          ),
        )
        continue
      }
      if (table.has(item.name)) {
        diagnostics.push(
          createDiagnostic('info', 'layout/override', `自定义布局 "${item.name}" 覆盖了同名内置布局`),
        )
      }
      table.set(item.name, item)
    }
  } else if (custom !== undefined && custom !== null) {
    diagnostics.push(
      createDiagnostic('warning', 'layout/not-array', 'layouts 必须是数组，已忽略'),
    )
  }

  const fallback = table.get('default') ?? BUILTIN_LAYOUTS[0]

  const registry: LayoutRegistry = {
    get(name: string) {
      return table.get(name) ?? fallback
    },
    has(name: string) {
      return table.has(name)
    },
    list() {
      return [...table.values()]
    },
  }

  return { registry, diagnostics }
}
