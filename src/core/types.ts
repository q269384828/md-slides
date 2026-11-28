import type { Diagnostic } from './diagnostics'

export type ThemeName = 'paper' | 'midnight' | 'aurora' | 'minimal' | 'solar'
export type AspectRatio = '16/9' | '4/3' | '16/10'
export type TransitionName = 'none' | 'fade' | 'slide' | 'zoom'
export type AnimateName = 'none' | 'fade' | 'fade-up' | 'fade-left'
export type FitMode = 'none' | 'shrink'
/** `hold` = 显示但不递增；`skip` = 隐藏且不递增 */
export type PaginateMode = boolean | 'hold' | 'skip'

export type ConfigSource = 'default' | 'frontmatter' | 'file' | 'panel'

export interface SlideDirectives {
  layout?: string
  class?: string
  header?: string
  footer?: string
  background?: string
  backgroundOpacity?: number
  backgroundSize?: string
  image?: string
  paginate?: PaginateMode
  transition?: TransitionName
  animate?: AnimateName
  fit?: FitMode
  title?: string
  zoom?: number
  hide?: boolean
}

/** 级联计算后，每页真正生效的指令 */
export interface ResolvedDirectives {
  layout: string
  class: string
  header: string
  footer: string
  background?: string
  backgroundOpacity: number
  backgroundSize?: string
  image?: string
  paginate: PaginateMode
  transition: TransitionName
  animate: AnimateName
  fit: FitMode
  title: string
  zoom: number
  hide: boolean
}

/** 会向后级联的字段；其余字段只作用于本页 */
export const INHERITABLE_KEYS: ReadonlyArray<keyof SlideDirectives> = [
  'class',
  'header',
  'footer',
  'background',
  'backgroundOpacity',
  'backgroundSize',
  'paginate',
  'transition',
  'animate',
  'fit',
]

export interface DeckConfig {
  title: string
  subtitle: string
  author: string
  date: string
  theme: ThemeName
  themeConfig: Record<string, string>
  aspectRatio: AspectRatio
  canvasWidth: number
  paginate: boolean
  transition: TransitionName
  transitionDuration: number
  animate: AnimateName
  animateDelay: number
  footer: string
  /** 归一化后的标题级别集合；空数组表示关闭 */
  headingDivider: number[]
  defaults: SlideDirectives
}

export const THEME_LIST: ReadonlyArray<{
  name: ThemeName
  label: string
  tone: 'light' | 'dark'
  preview: string
}> = [
  { name: 'paper', label: '纸张', tone: 'light', preview: '#faf7f2' },
  { name: 'minimal', label: '极简', tone: 'light', preview: '#ffffff' },
  { name: 'solar', label: '暖阳', tone: 'light', preview: '#fff8ec' },
  { name: 'midnight', label: '午夜', tone: 'dark', preview: '#0d1117' },
  { name: 'aurora', label: '极光', tone: 'dark', preview: '#0b1020' },
]

export const THEME_NAMES: ThemeName[] = THEME_LIST.map((theme) => theme.name)

export function themeTone(theme: ThemeName): 'light' | 'dark' {
  return THEME_LIST.find((item) => item.name === theme)?.tone ?? 'dark'
}

export function aspectValue(ratio: AspectRatio): number {
  switch (ratio) {
    case '4/3':
      return 4 / 3
    case '16/10':
      return 16 / 10
    case '16/9':
    default:
      return 16 / 9
  }
}

/** 逻辑画布：宽度可配，高度由比例推导。所有排版都以逻辑像素为准。 */
export function canvasSize(config: Pick<DeckConfig, 'aspectRatio' | 'canvasWidth'>): {
  width: number
  height: number
} {
  const width = Math.round(config.canvasWidth)
  return { width, height: Math.round(width / aspectValue(config.aspectRatio)) }
}

export const DEFAULT_CONFIG: DeckConfig = {
  title: '',
  subtitle: '',
  author: '',
  date: '',
  theme: 'midnight',
  themeConfig: {},
  aspectRatio: '16/9',
  canvasWidth: 1280,
  paginate: true,
  transition: 'fade',
  transitionDuration: 300,
  animate: 'fade-up',
  animateDelay: 60,
  footer: '',
  headingDivider: [],
  defaults: {},
}

export type SeparatorKind = 'dash' | 'comment'
export type SeparatorSkipReason = 'in-fence' | 'in-comment' | 'frontmatter' | 'trailing'

/** 源文件里每一个"看起来像分页符"的行，以及它最终的命运 */
export interface SeparatorInfo {
  line: number
  text: string
  kind: SeparatorKind
  used: boolean
  reason?: SeparatorSkipReason
}

export interface AutoSplitInfo {
  line: number
  level: number
  text: string
}

export interface SlideSegment {
  /** 1-based 页号（按切分顺序，未考虑 hide） */
  number: number
  /** 1-based，含指令块 */
  startLine: number
  /** 1-based，含 */
  endLine: number
  /** 1-based，正文（去掉指令注释与备注后）第一行所在行号 */
  contentLine: number
  /** 原始片段（含指令注释） */
  fullRaw: string
  /** 去掉指令注释与备注后的正文 */
  raw: string
  /** 本页的原始指令条目（未级联），`_` 前缀的键已记录在 spotKeys */
  rawDirectives: Record<string, unknown>
  spotKeys: string[]
  /** 由 headingDivider 自动切出时，记录触发它的标题 */
  autoSplit?: AutoSplitInfo
  firstLine: string
  /** 页末 HTML 注释备注 */
  trailingNote?: string
}

export interface SplitResult {
  frontmatter: {
    raw: string
    startLine: number
    endLine: number
    data: Record<string, unknown>
  } | null
  segments: SlideSegment[]
  separators: SeparatorInfo[]
  autoSplits: AutoSplitInfo[]
  totalLines: number
  diagnostics: Diagnostic[]
}

export interface HeadingItem {
  level: number
  text: string
}

export interface SlotView {
  key: string
  area: string
  html: string
  hasContent: boolean
  align?: 'start' | 'center' | 'end'
}

export interface Slide {
  number: number
  /** 实际显示的页码（paginate 为 skip/hold 时可能为 null 或与上一页相同） */
  pageNumber: number | null
  startLine: number
  endLine: number
  raw: string
  fullRaw: string
  /** 级联后生效的指令 */
  directives: ResolvedDirectives
  layoutName: string
  layoutLabel: string
  gridStyle: Record<string, string>
  layoutVars: Record<string, string>
  slots: SlotView[]
  notes: string
  notesHtml: string
  title: string
  headings: HeadingItem[]
  /** 本页的分步总数；0 表示没有使用渐进显示 */
  totalSteps: number
  diagnostics: Diagnostic[]
  /** 渲染层回填：内容是否超出画布 */
  overflow?: boolean
}

export interface DeckStats {
  slides: number
  hidden: number
  lines: number
  bytes: number
  compileMs: number
  codes: number
  images: number
}

export interface Deck {
  config: DeckConfig
  configSources: Partial<Record<keyof DeckConfig, ConfigSource>>
  slides: Slide[]
  diagnostics: Diagnostic[]
  split: SplitResult
  stats: DeckStats
  meta: {
    title: string
    author: string
    fileLabel: string
  }
}

export interface CompileOptions {
  /** deck.config.json 的内容 */
  fileConfig?: Record<string, unknown> | null
  /** 设置面板的临时覆盖 */
  overrides?: Partial<DeckConfig> | null
  fileLabel?: string
  /** 关闭代码高亮（测试或降级用） */
  highlight?: boolean
}
