import type { AnimateName, FitMode, PaginateMode, TransitionName } from './types'

export const DIRECTIVE_KEYS = [
  'layout',
  'class',
  'header',
  'footer',
  'background',
  'backgroundOpacity',
  'backgroundSize',
  'image',
  'paginate',
  'transition',
  'animate',
  'fit',
  'title',
  'zoom',
  'hide',
] as const

export type DirectiveKey = (typeof DIRECTIVE_KEYS)[number]

export const TRANSITION_VALUES: TransitionName[] = ['none', 'fade', 'slide', 'zoom']
export const ANIMATE_VALUES: AnimateName[] = ['none', 'fade', 'fade-up', 'fade-left']
export const FIT_VALUES: FitMode[] = ['none', 'shrink']
const PAGINATE_VALUES: PaginateMode[] = [true, false, 'hold', 'skip']

export type NormalizeResult =
  | { ok: true; key: DirectiveKey; value: unknown }
  | { ok: false; message: string }

function asNumber(value: unknown): number | null {
  const numeric = typeof value === 'string' ? Number(value) : value
  return typeof numeric === 'number' && Number.isFinite(numeric) ? numeric : null
}

/** 单个指令值的类型校验与归一化。错误不抛出，交给调用方聚合成诊断。 */
export function normalizeDirective(key: string, value: unknown): NormalizeResult {
  switch (key) {
    case 'layout':
      return typeof value === 'string' && value.trim() !== ''
        ? { ok: true, key, value: value.trim() }
        : { ok: false, message: 'layout 必须是非空字符串' }

    case 'class':
    case 'header':
    case 'footer':
    case 'background':
    case 'backgroundSize':
    case 'image':
      if (typeof value === 'string') return { ok: true, key, value }
      if (value === null) return { ok: true, key, value: '' }
      return { ok: false, message: `${key} 必须是字符串` }

    case 'backgroundOpacity': {
      const numeric = asNumber(value)
      if (numeric === null || numeric < 0 || numeric > 1) {
        return { ok: false, message: 'backgroundOpacity 需在 0~1 之间' }
      }
      return { ok: true, key, value: numeric }
    }

    case 'zoom': {
      const numeric = asNumber(value)
      if (numeric === null || numeric < 0.4 || numeric > 2) {
        return { ok: false, message: 'zoom 需在 0.4~2 之间' }
      }
      return { ok: true, key, value: numeric }
    }

    case 'paginate':
      return PAGINATE_VALUES.includes(value as PaginateMode)
        ? { ok: true, key, value }
        : { ok: false, message: 'paginate 只能是 true / false / hold / skip' }

    case 'transition':
      return TRANSITION_VALUES.includes(value as TransitionName)
        ? { ok: true, key, value }
        : { ok: false, message: `transition 可用：${TRANSITION_VALUES.join(' / ')}` }

    case 'animate':
      return ANIMATE_VALUES.includes(value as AnimateName)
        ? { ok: true, key, value }
        : { ok: false, message: `animate 可用：${ANIMATE_VALUES.join(' / ')}` }

    case 'fit':
      return FIT_VALUES.includes(value as FitMode)
        ? { ok: true, key, value }
        : { ok: false, message: `fit 可用：${FIT_VALUES.join(' / ')}` }

    case 'title':
      return typeof value === 'string'
        ? { ok: true, key, value }
        : { ok: false, message: 'title 必须是字符串' }

    case 'hide':
      return typeof value === 'boolean'
        ? { ok: true, key, value }
        : { ok: false, message: 'hide 必须是 true / false' }

    default:
      return { ok: false, message: `未知指令 "${key}"，可用：${DIRECTIVE_KEYS.join(' / ')}` }
  }
}
