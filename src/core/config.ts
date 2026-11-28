import { createDiagnostic, type Diagnostic } from './diagnostics'
import { normalizeDirective } from './directive-values'
import {
  DEFAULT_CONFIG,
  THEME_NAMES,
  type AspectRatio,
  type AnimateName,
  type ConfigSource,
  type DeckConfig,
  type SlideDirectives,
  type ThemeName,
  type TransitionName,
} from './types'

export interface ConfigLayer {
  source: ConfigSource
  data: Record<string, unknown> | null | undefined
}

export interface ResolvedConfig {
  config: DeckConfig
  sources: Partial<Record<keyof DeckConfig, ConfigSource>>
  diagnostics: Diagnostic[]
}

const TRANSITIONS: TransitionName[] = ['none', 'fade', 'slide', 'zoom']
const ANIMATES: AnimateName[] = ['none', 'fade', 'fade-up', 'fade-left']
const RATIOS: AspectRatio[] = ['16/9', '4/3', '16/10']

/** 由其它模块消费的键（不是 DeckConfig 字段，但合法） */
const EXTRA_KEYS = new Set(['layouts', 'defaults', 'themeConfig'])

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function normalizeRatio(value: unknown): AspectRatio | null {
  if (typeof value === 'number') {
    if (Math.abs(value - 16 / 9) < 0.02) return '16/9'
    if (Math.abs(value - 4 / 3) < 0.02) return '4/3'
    if (Math.abs(value - 16 / 10) < 0.02) return '16/10'
    return null
  }
  if (typeof value !== 'string') return null
  const cleaned = value.trim().replaceAll(/\s+/g, '').replace(':', '/')
  return RATIOS.find((ratio) => ratio === cleaned) ?? null
}

function clampNumber(value: unknown, min: number, max: number): number | null {
  const number = typeof value === 'string' ? Number(value) : value
  if (typeof number !== 'number' || !Number.isFinite(number)) return null
  return Math.min(max, Math.max(min, Math.round(number)))
}

function parseLevelList(input: unknown): number[] | null {
  const numeric = typeof input === 'string' ? Number(input) : input
  if (typeof numeric !== 'number' || !Number.isInteger(numeric) || numeric < 1 || numeric > 6) {
    return null
  }
  return [numeric]
}

function normalizeHeadingDivider(value: unknown): number[] | null {
  if (value === undefined || value === null || value === 0 || value === false || value === '0') {
    return []
  }
  if (Array.isArray(value)) {
    const levelsResult: number[] = []
    for (const item of value) {
      const parsed = parseLevelList(item)
      if (!parsed) return null
      levelsResult.push(...parsed)
    }
    return [...new Set(levelsResult)].toSorted((a, b) => a - b)
  }
  return parseLevelList(value)
}

function normalizeThemeConfig(value: unknown): Record<string, string> | null {
  if (!isRecord(value)) return null
  const result: Record<string, string> = {}
  for (const [key, item] of Object.entries(value)) {
    if (typeof item === 'string' || typeof item === 'number') result[key] = String(item)
  }
  return result
}

function normalizePageDefaults(
  value: unknown,
  diagnostics: Diagnostic[],
): SlideDirectives | null {
  if (!isRecord(value)) return null
  const result: SlideDirectives = {}
  for (const [key, item] of Object.entries(value)) {
    const normalized = normalizeDirective(key, item)
    if (!normalized.ok) {
      diagnostics.push(
        createDiagnostic('warning', 'config/bad-default', `defaults.${key} 无效：${normalized.message}`),
      )
      continue
    }
    ;(result as Record<string, unknown>)[normalized.key] = normalized.value
  }
  return result
}

/**
 * 按优先级合并配置：defaults < frontmatter < deck.config.json < 设置面板。
 * 无效键被忽略并记入诊断，绝不让整份文档编译失败。
 */
export function resolveDeckConfig(layers: ConfigLayer[]): ResolvedConfig {
  const config: DeckConfig = { ...DEFAULT_CONFIG, themeConfig: {}, headingDivider: [], defaults: {} }
  const sources: Partial<Record<keyof DeckConfig, ConfigSource>> = {}
  const diagnostics: Diagnostic[] = []

  for (const key of Object.keys(DEFAULT_CONFIG) as Array<keyof DeckConfig>) {
    sources[key] = 'default'
  }

  for (const layer of layers) {
    if (!isRecord(layer.data)) continue

    for (const key of Object.keys(layer.data)) {
      if (!(key in DEFAULT_CONFIG) && !EXTRA_KEYS.has(key)) {
        diagnostics.push(
          createDiagnostic(
            'info',
            'config/unknown-key',
            `配置项 "${key}" 未知，已忽略（可用：${Object.keys(DEFAULT_CONFIG).join(' / ')}）`,
          ),
        )
      }
    }

    const data = layer.data

    if (typeof data.title === 'string') {
      config.title = data.title
      sources.title = layer.source
    }
    if (typeof data.subtitle === 'string') {
      config.subtitle = data.subtitle
      sources.subtitle = layer.source
    }
    if (typeof data.author === 'string') {
      config.author = data.author
      sources.author = layer.source
    }
    if (typeof data.date === 'string') {
      config.date = data.date
      sources.date = layer.source
    }
    if (typeof data.footer === 'string') {
      config.footer = data.footer
      sources.footer = layer.source
    }

    if (data.theme !== undefined) {
      if (typeof data.theme === 'string' && THEME_NAMES.includes(data.theme as ThemeName)) {
        config.theme = data.theme as ThemeName
        sources.theme = layer.source
      } else {
        diagnostics.push(
          createDiagnostic(
            'warning',
            'config/bad-theme',
            `theme "${String(data.theme)}" 不存在，可用：${THEME_NAMES.join(' / ')}`,
          ),
        )
      }
    }

    if (data.themeConfig !== undefined) {
      const themeConfig = normalizeThemeConfig(data.themeConfig)
      if (themeConfig) {
        config.themeConfig = { ...config.themeConfig, ...themeConfig }
        sources.themeConfig = layer.source
      } else {
        diagnostics.push(
          createDiagnostic('warning', 'config/bad-theme-config', 'themeConfig 必须是键值对象'),
        )
      }
    }

    if (data.aspectRatio !== undefined) {
      const ratio = normalizeRatio(data.aspectRatio)
      if (ratio) {
        config.aspectRatio = ratio
        sources.aspectRatio = layer.source
      } else {
        diagnostics.push(
          createDiagnostic(
            'warning',
            'config/bad-ratio',
            `aspectRatio "${String(data.aspectRatio)}" 无法识别，可用：16/9 · 4/3 · 16/10`,
          ),
        )
      }
    }

    if (data.canvasWidth !== undefined) {
      const width = clampNumber(data.canvasWidth, 640, 2560)
      if (width === null) {
        diagnostics.push(
          createDiagnostic('warning', 'config/bad-canvas', 'canvasWidth 需在 640~2560 之间'),
        )
      } else {
        config.canvasWidth = width
        sources.canvasWidth = layer.source
      }
    }

    if (data.paginate !== undefined) {
      if (typeof data.paginate === 'boolean') {
        config.paginate = data.paginate
        sources.paginate = layer.source
      } else {
        diagnostics.push(
          createDiagnostic('warning', 'config/bad-paginate', 'paginate 必须是 true / false'),
        )
      }
    }

    if (data.transition !== undefined) {
      if (typeof data.transition === 'string' && TRANSITIONS.includes(data.transition as TransitionName)) {
        config.transition = data.transition as TransitionName
        sources.transition = layer.source
      } else {
        diagnostics.push(
          createDiagnostic(
            'warning',
            'config/bad-transition',
            `transition "${String(data.transition)}" 不存在，可用：${TRANSITIONS.join(' / ')}`,
          ),
        )
      }
    }

    if (data.transitionDuration !== undefined) {
      const value = clampNumber(data.transitionDuration, 0, 800)
      if (value === null) {
        diagnostics.push(
          createDiagnostic('warning', 'config/bad-duration', 'transitionDuration 必须是 0~800 的数字'),
        )
      } else {
        config.transitionDuration = value
        sources.transitionDuration = layer.source
      }
    }

    if (data.animate !== undefined) {
      if (typeof data.animate === 'string' && ANIMATES.includes(data.animate as AnimateName)) {
        config.animate = data.animate as AnimateName
        sources.animate = layer.source
      } else {
        diagnostics.push(
          createDiagnostic(
            'warning',
            'config/bad-animate',
            `animate "${String(data.animate)}" 不存在，可用：${ANIMATES.join(' / ')}`,
          ),
        )
      }
    }

    if (data.animateDelay !== undefined) {
      const value = clampNumber(data.animateDelay, 0, 300)
      if (value === null) {
        diagnostics.push(
          createDiagnostic('warning', 'config/bad-delay', 'animateDelay 必须是 0~300 的数字'),
        )
      } else {
        config.animateDelay = value
        sources.animateDelay = layer.source
      }
    }

    if (data.headingDivider !== undefined) {
      const levels = normalizeHeadingDivider(data.headingDivider)
      if (levels === null) {
        diagnostics.push(
          createDiagnostic(
            'warning',
            'config/bad-heading-divider',
            'headingDivider 需为 0、1~6 的整数，或它们的数组',
          ),
        )
      } else {
        config.headingDivider = levels
        sources.headingDivider = layer.source
      }
    }

    if (data.defaults !== undefined) {
      const defaults = normalizePageDefaults(data.defaults, diagnostics)
      if (defaults === null) {
        diagnostics.push(
          createDiagnostic('warning', 'config/bad-defaults', 'defaults 必须是键值对象'),
        )
      } else {
        config.defaults = { ...config.defaults, ...defaults }
        sources.defaults = layer.source
      }
    }
  }

  return { config, sources, diagnostics }
}
