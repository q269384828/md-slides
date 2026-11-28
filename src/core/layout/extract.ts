import { createDiagnostic, type Diagnostic } from '../diagnostics'
import { escapeAttr, escapeHtml } from '../escape'
import type { HeadingItem, SlotView } from '../types'
import type { ContentSelector, LayoutDefinition, SlotDefinition } from './types'

/** 只描述本模块用到的 token 形状，避免把 markdown-it 的类型细节泄漏到外层 */
export interface MdToken {
  type: string
  tag: string
  attrs: Array<[string, string]> | null
  map: [number, number] | null
  nesting: number
  level: number
  children: MdToken[] | null
  content: string
  markup: string
  info: string
  meta: Record<string, unknown> | null
  block: boolean
  hidden: boolean
}

export type BlockKind =
  | 'heading'
  | 'paragraph'
  | 'list'
  | 'blockquote'
  | 'table'
  | 'fence'
  | 'hr'
  | 'html'
  | 'container'
  | 'other'

export interface TokenBlock {
  start: number
  end: number
  kind: BlockKind
  tag: string
  containerName?: string
  /** 大于 0 表示该块属于某一个渐进显示步骤（ADR-0021） */
  step?: number
  tokens: MdToken[]
}

const NOTES_CONTAINER = 'notes'

export function isNotesBlock(block: TokenBlock): boolean {
  return block.kind === 'container' && block.containerName === NOTES_CONTAINER
}

function makeBlock(tokens: MdToken[], start: number, end: number): TokenBlock {
  const first = tokens[0]
  const type = first?.type ?? 'other'
  let kind: BlockKind = 'other'
  let containerName: string | undefined

  if (type === 'heading_open') kind = 'heading'
  else if (type === 'paragraph_open') kind = 'paragraph'
  else if (type === 'bullet_list_open' || type === 'ordered_list_open') kind = 'list'
  else if (type === 'blockquote_open') kind = 'blockquote'
  else if (type === 'table_open') kind = 'table'
  else if (type === 'fence' || type === 'code_block') kind = 'fence'
  else if (type === 'hr') kind = 'hr'
  else if (type === 'html_block') kind = 'html'
  else if (type.startsWith('container_')) {
    kind = 'container'
    containerName = /^container_(.+)_open$/.exec(type)?.[1]
  }

  return { start, end, kind, tag: first?.tag ?? '', containerName, tokens }
}

/** 把 token 流按"顶层块"切开：标题/段落/列表/代码块/容器各成一块 */
export function toBlocks(tokens: MdToken[]): TokenBlock[] {
  const blocks: TokenBlock[] = []
  let index = 0

  while (index < tokens.length) {
    const token = tokens[index]
    if (token.nesting === 1) {
      let cursor = index + 1
      while (cursor < tokens.length) {
        if (tokens[cursor].nesting === -1 && tokens[cursor].level === token.level) break
        cursor += 1
      }
      const end = Math.min(cursor + 1, tokens.length)
      blocks.push(makeBlock(tokens.slice(index, end), index, end))
      index = end
    } else {
      blocks.push(makeBlock([token], index, index + 1))
      index += 1
    }
  }

  return blocks
}

export interface SlotChunk {
  name: string
  blocks: TokenBlock[]
}

export function createSlotChunk(name: string, tokens: MdToken[]): SlotChunk {
  return { name, blocks: toBlocks(tokens) }
}

/** 槽位段在页面内的渲染顺序：default 在前，其余按出现顺序 */
export function orderChunks(chunks: SlotChunk[]): SlotChunk[] {
  const defaultChunk = chunks.find((chunk) => chunk.name === 'default')
  const rest = chunks.filter((chunk) => chunk !== defaultChunk)
  return defaultChunk ? [defaultChunk, ...rest] : rest
}

export function collectHeadings(chunks: SlotChunk[]): HeadingItem[] {
  const headings: HeadingItem[] = []
  for (const chunk of orderChunks(chunks)) {
    for (const block of chunk.blocks) {
      if (block.kind !== 'heading') continue
      const level = Number(block.tag.replace('h', '')) || 1
      const inline = block.tokens.find((token) => token.type === 'inline')
      headings.push({ level, text: (inline?.content ?? '').trim() })
    }
  }
  return headings
}

function blockInlineText(block: TokenBlock): string {
  return (block.tokens.find((token) => token.type === 'inline')?.content ?? '').trim()
}

export function findSlideTitle(chunks: SlotChunk[]): string {
  const ordered = orderChunks(chunks)

  for (const chunk of ordered) {
    const h1 = chunk.blocks.find((block) => block.kind === 'heading' && block.tag === 'h1')
    if (h1) return blockInlineText(h1)
  }
  for (const chunk of ordered) {
    const any = chunk.blocks.find((block) => block.kind === 'heading')
    if (any) return blockInlineText(any)
  }
  return ''
}

/** 收集所有 `::: notes` 块（布局抽取会忽略它们） */
export function collectNotes(chunks: SlotChunk[]): TokenBlock[] {
  const notes: TokenBlock[] = []
  for (const chunk of chunks) {
    for (const block of chunk.blocks) {
      if (isNotesBlock(block)) notes.push(block)
    }
  }
  return notes
}

function innerTokens(block: TokenBlock): MdToken[] {
  return block.tokens.length >= 2 ? block.tokens.slice(1, -1) : []
}

export function containerInnerTokens(block: TokenBlock): MdToken[] {
  return innerTokens(block)
}

interface FoundImage {
  src: string
  alt: string
  title: string
}

function findImage(block: TokenBlock): FoundImage | null {
  for (const token of block.tokens) {
    if (token.type !== 'inline' || !token.children) continue
    for (const child of token.children) {
      if (child.type !== 'image') continue
      const attrs = new Map(child.attrs ?? [])
      const src = attrs.get('src') ?? ''
      if (!src) continue
      return {
        src,
        alt: attrs.get('alt') ?? child.content ?? '',
        title: attrs.get('title') ?? '',
      }
    }
  }
  return null
}

function imageHtml(src: string, alt = '', title = ''): string {
  const titleAttr = title ? ` title="${escapeAttr(title)}"` : ''
  return `<img class="slide-image" src="${escapeAttr(src)}" alt="${escapeAttr(alt)}"${titleAttr}>`
}

export interface ExtractMeta {
  author?: string
  subtitle?: string
  date?: string
  image?: string
}

export interface ExtractOptions {
  chunks: SlotChunk[]
  layout: LayoutDefinition
  render: (tokens: MdToken[]) => string
  /** 渲染整块；默认等于 render(block.tokens)。分步容器需要它来包一层 .step */
  renderBlock?: (block: TokenBlock) => string
  meta: ExtractMeta
}

export interface ExtractResult {
  slots: SlotView[]
  diagnostics: Diagnostic[]
}

interface SlotResult {
  html: string
  hasContent: boolean
}

function selectorsOf(slot: SlotDefinition): ContentSelector[] {
  return Array.isArray(slot.select) ? slot.select : [slot.select]
}

/**
 * 两阶段抽取：先取"具体"槽位（title/slot/container/image/…），最后 body 兜底拿剩余内容。
 * 每个块最多被消费一次，因此不会出现同一段文字在页面上重复出现。
 */
export function extractSlots(options: ExtractOptions): ExtractResult {
  const { layout, render, meta } = options
  const renderBlock = options.renderBlock ?? ((block: TokenBlock) => render(block.tokens))
  const diagnostics: Diagnostic[] = []

  const chunkBlocks = options.chunks.map((chunk) => ({
    name: chunk.name,
    blocks: chunk.blocks.filter((block) => !isNotesBlock(block)),
  }))
  const ordered = orderChunks(chunkBlocks)
  const consumed = new Set<TokenBlock>()

  /** 布局里显式声明的具名槽位（不含 default）：这些 `::: name` 容器归各自槽位，不被 default/body 吞掉 */
  const namedSlots = new Set<string>()
  for (const slot of layout.slots ?? []) {
    for (const selector of selectorsOf(slot)) {
      if ((selector.kind === 'slot' || selector.kind === 'container') && selector.name !== 'default') {
        namedSlots.add(selector.name)
      }
    }
  }

  const isSlotContainer = (block: TokenBlock): boolean =>
    block.kind === 'container' && !!block.containerName && namedSlots.has(block.containerName)

  const unconsumed = (blocks: TokenBlock[]): TokenBlock[] =>
    blocks.filter((block) => !consumed.has(block) && !isSlotContainer(block))

  const findAcross = (predicate: (block: TokenBlock) => boolean): TokenBlock | null => {
    for (const chunk of ordered) {
      const found = chunk.blocks.find((block) => !consumed.has(block) && predicate(block))
      if (found) return found
    }
    return null
  }

  const findSlotBlocks = (name: string): { blocks: TokenBlock[]; inner: boolean } | null => {
    const chunk = ordered.find((item) => item.name === name)
    if (chunk) {
      const blocks = unconsumed(chunk.blocks)
      if (blocks.length > 0) return { blocks, inner: false }
    }
    const container = findAcross(
      (block) => block.kind === 'container' && block.containerName === name,
    )
    if (container) return { blocks: [container], inner: true }
    return null
  }

  const pick = (slot: SlotDefinition): SlotResult => {
    for (const selector of selectorsOf(slot)) {
      if (selector.kind === 'body') continue

      if (selector.kind === 'meta') {
        const value = meta[selector.key]
        if (!value || value.trim() === '') continue
        if (selector.key === 'image') {
          return { html: imageHtml(value), hasContent: true }
        }
        return { html: `<p class="slot-meta">${escapeHtml(value)}</p>`, hasContent: true }
      }

      if (selector.kind === 'slot') {
        const found = findSlotBlocks(selector.name)
        if (!found) continue
        for (const block of found.blocks) consumed.add(block)
        return {
          html: found.blocks
            .map((block) => (found.inner ? render(innerTokens(block)) : renderBlock(block)))
            .join('\n'),
          hasContent: true,
        }
      }

      if (selector.kind === 'title') {
        const h1 = findAcross((block) => block.kind === 'heading' && block.tag === 'h1')
        if (h1) {
          consumed.add(h1)
          return { html: renderBlock(h1), hasContent: true }
        }
        const any = findAcross((block) => block.kind === 'heading')
        if (any) {
          consumed.add(any)
          diagnostics.push(
            createDiagnostic('info', 'layout/title-fallback', '未找到 H1，已使用第一个标题作为页面标题'),
          )
          return { html: renderBlock(any), hasContent: true }
        }
        continue
      }

      if (selector.kind === 'heading') {
        const block = findAcross(
          (item) => item.kind === 'heading' && item.tag === `h${selector.level}`,
        )
        if (!block) continue
        consumed.add(block)
        return { html: renderBlock(block), hasContent: true }
      }

      if (selector.kind === 'container') {
        const block = findAcross(
          (item) => item.kind === 'container' && item.containerName === selector.name,
        )
        if (!block) continue
        consumed.add(block)
        return { html: render(innerTokens(block)), hasContent: true }
      }

      if (selector.kind === 'image') {
        const block = findAcross((item) => findImage(item) !== null)
        if (!block) continue
        const image = findImage(block)
        consumed.add(block)
        if (!image) continue
        return { html: imageHtml(image.src, image.alt, image.title), hasContent: true }
      }

      if (selector.kind === 'list') {
        const block = findAcross((item) => item.kind === 'list')
        if (!block) continue
        consumed.add(block)
        return { html: renderBlock(block), hasContent: true }
      }

      if (selector.kind === 'quote') {
        const block = findAcross((item) => item.kind === 'blockquote')
        if (!block) continue
        consumed.add(block)
        return { html: renderBlock(block), hasContent: true }
      }
    }

    return { html: '', hasContent: false }
  }

  const slotDefinitions = layout.slots ?? []
  const bodySlots = slotDefinitions.filter((slot) =>
    selectorsOf(slot).some((selector) => selector.kind === 'body'),
  )
  const normalSlots = slotDefinitions.filter((slot) => !bodySlots.includes(slot))
  const results = new Map<string, SlotResult>()

  for (const slot of normalSlots) {
    results.set(slot.key, pick(slot))
  }

  for (const slot of bodySlots) {
    const remaining = ordered.flatMap((chunk) => unconsumed(chunk.blocks))
    for (const block of remaining) consumed.add(block)
    results.set(slot.key, {
      html: remaining.map((block) => renderBlock(block)).join('\n'),
      hasContent: remaining.length > 0,
    })
  }
  const fallback = layout.fallback
  if (fallback) {
    const emptyTargets = fallback.distribute.filter((key) => !results.get(key)?.hasContent)
    if (emptyTargets.length > 0) {
      const remaining = ordered.flatMap((chunk) => unconsumed(chunk.blocks))
      if (remaining.length > 0) {
        const per = Math.ceil(remaining.length / emptyTargets.length)
        emptyTargets.forEach((key, order) => {
          const slice = remaining.slice(order * per, order * per + per)
          for (const block of slice) consumed.add(block)
          results.set(key, {
            html: slice.map((block) => renderBlock(block)).join('\n'),
            hasContent: slice.length > 0,
          })
        })
        diagnostics.push(
          createDiagnostic(
            'info',
            'layout/fallback',
            '未使用 ::right:: 槽位，已把剩余内容平均分配到各栏（建议用 ::right:: 明确分栏）',
          ),
        )
      } else if (layout.name === 'two-cols') {
        diagnostics.push(
          createDiagnostic(
            'warning',
            'layout/empty-columns',
            'two-cols 布局需要内容：默认槽位在左，::right:: 在右',
          ),
        )
      }
    }
  }

  const slots: SlotView[] = []
  for (const slot of slotDefinitions) {
    const result = results.get(slot.key)
    const hasContent = result?.hasContent ?? false
    if (!hasContent && slot.empty !== 'reserve') continue
    slots.push({
      key: slot.key,
      area: slot.area,
      html: result?.html ?? '',
      hasContent,
      align: slot.align,
    })
  }

  return { slots, diagnostics }
}
