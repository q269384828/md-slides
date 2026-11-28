import { resolveDeckConfig } from './config'
import { createDiagnostic, sortDiagnostics, type Diagnostic } from './diagnostics'
import { readFrontmatter } from './frontmatter'
import {
  collectHeadings,
  collectNotes,
  containerInnerTokens,
  createSlotChunk,
  extractSlots,
  findSlideTitle,
  type MdToken,
  type SlotChunk,
  type TokenBlock,
} from './layout/extract'
import { buildLayoutRegistry } from './layout/registry'
import { createMarkdown } from './markdown/createMarkdown'
import { getHighlighter, highlightCode, prepareLanguages, shikiThemeFor, type HighlighterLike } from './markdown/highlight'
import { splitSlotChunks } from './slots'
import { splitDeck } from './splitter'
import { expandSteps } from './steps'
import {
  INHERITABLE_KEYS,
  themeTone,
  type CompileOptions,
  type Deck,
  type DeckConfig,
  type ResolvedDirectives,
  type Slide,
  type SlideDirectives,
  type SlideSegment,
} from './types'

function now(): number {
  return typeof performance === 'undefined' ? Date.now() : performance.now()
}

function stripTags(html: string): string {
  return html.replaceAll(/<[^>]+>/g, ' ').replaceAll(/\s+/g, ' ').trim()
}

/** 结构树里显示的兜底标题：去掉 Markdown 标记，截断到 40 字 */
function cleanFirstLine(line: string): string {
  return line
    .replace(/^(?:[>#*+\-\d.\s]+)/, '')
    .replace(/[*_`~[\]]/g, '')
    .trim()
    .slice(0, 40)
}

function collectLayouts(source: Record<string, unknown> | null | undefined, bucket: unknown[]): void {
  const layouts = source?.layouts
  if (Array.isArray(layouts)) bucket.push(...layouts)
}

function isInheritable(key: string): key is keyof SlideDirectives {
  return (INHERITABLE_KEYS as readonly string[]).includes(key)
}

/** 把上一页继承下来的值与本页指令合并；spot 键只作用于本页 */
function foldDirectives(
  base: SlideDirectives,
  inherited: SlideDirectives,
  segment: SlideSegment,
  nextInherited: SlideDirectives,
): SlideDirectives {
  const merged: SlideDirectives = { ...base, ...inherited }
  const spot = new Set(segment.spotKeys)
  const values = segment.rawDirectives as SlideDirectives

  for (const [key, value] of Object.entries(values)) {
    if (key === 'layout') continue
    if (spot.has(key)) continue
    ;(merged as Record<string, unknown>)[key] = value
    if (isInheritable(key)) {
      ;(nextInherited as Record<string, unknown>)[key] = value
    }
  }
  for (const [key, value] of Object.entries(values)) {
    if (key === 'layout' || !spot.has(key)) continue
    ;(merged as Record<string, unknown>)[key] = value
  }
  if (values.layout) merged.layout = values.layout

  return merged
}

function resolveDirectives(merged: SlideDirectives, config: DeckConfig): ResolvedDirectives {
  return {
    layout: merged.layout ?? 'default',
    class: merged.class ?? '',
    header: merged.header ?? '',
    footer: merged.footer ?? config.footer,
    background: merged.background,
    backgroundOpacity: merged.backgroundOpacity ?? 0.35,
    backgroundSize: merged.backgroundSize,
    image: merged.image,
    paginate: merged.paginate ?? config.paginate,
    transition: merged.transition ?? config.transition,
    animate: merged.animate ?? config.animate,
    fit: merged.fit ?? 'none',
    title: merged.title ?? '',
    zoom: merged.zoom ?? 1,
    hide: merged.hide ?? false,
  }
}

/**
 * 编译入口：Markdown 源 + 配置 → 可渲染的 Deck 模型。
 * 纯函数、零 Vue 依赖，便于单测与将来迁移到 Worker（ADR-0011 / ADR-0013）。
 */
export async function compileDeck(source: string, options: CompileOptions = {}): Promise<Deck> {
  const startedAt = now()
  const panelOverrides = (options.overrides ?? null) as Record<string, unknown> | null

  const resolved = resolveDeckConfig([
    { source: 'frontmatter', data: readHeadmatterData(source) },
    { source: 'file', data: options.fileConfig ?? null },
    { source: 'panel', data: panelOverrides },
  ])
  const config = resolved.config
  const diagnostics: Diagnostic[] = [...resolved.diagnostics]

  const split = splitDeck(source, { headingDivider: config.headingDivider })
  diagnostics.push(...split.diagnostics)

  const customLayouts: unknown[] = []
  collectLayouts(split.frontmatter?.data, customLayouts)
  collectLayouts(options.fileConfig, customLayouts)
  const { registry, diagnostics: layoutDiagnostics } = buildLayoutRegistry(customLayouts)
  diagnostics.push(...layoutDiagnostics)

  const shikiTheme = shikiThemeFor(themeTone(config.theme))
  let highlighter: HighlighterLike | null = null

  const md = createMarkdown({
    highlight: (code, lang) =>
      highlighter ? highlightCode(highlighter, code, lang, shikiTheme) : null,
  })

  const parsed = split.segments.map((segment) => {
    const slotSplit = splitSlotChunks(segment.raw, segment.contentLine)
    const chunks: SlotChunk[] = slotSplit.chunks.map((chunk) =>
      createSlotChunk(chunk.name, md.parse(chunk.text, {}) as unknown as MdToken[]),
    )

    // 分步编号跨槽位连续（ADR-0021）
    let stepCursor = 0
    for (const chunk of chunks) {
      const expanded = expandSteps(chunk.blocks, stepCursor)
      chunk.blocks = expanded.blocks
      stepCursor = expanded.totalSteps
    }

    return { segment, chunks, ignoredMarkers: slotSplit.ignored, totalSteps: stepCursor }
  })

  const languages = new Set<string>()
  let codeCount = 0
  let imageCount = 0

  for (const { chunks } of parsed) {
    for (const chunk of chunks) {
      for (const block of chunk.blocks) {
        for (const token of block.tokens) {
          if (token.type === 'fence') {
            codeCount += 1
            const lang = (token.info ?? '').trim().split(/\s+/)[0]
            if (lang && lang !== 'mermaid') languages.add(lang)
          }
          if (token.type === 'inline' && token.children) {
            imageCount += token.children.filter((child) => child.type === 'image').length
          }
        }
      }
    }
  }

  if (options.highlight !== false) {
    try {
      highlighter =
        languages.size > 0
          ? await prepareLanguages(shikiTheme, languages)
          : await getHighlighter(shikiTheme)
    } catch (error) {
      diagnostics.push(
        createDiagnostic(
          'warning',
          'highlight/unavailable',
          `代码高亮不可用，已降级为纯文本：${error instanceof Error ? error.message : String(error)}`,
        ),
      )
    }
  }

  const renderTokens = (tokens: MdToken[]): string =>
    md.renderer.render(tokens as unknown as never[], md.options, {})

  const renderBlock = (block: TokenBlock): string => {
    const html = renderTokens(block.tokens)
    return block.step ? `<div class="step" data-step="${block.step}">${html}</div>` : html
  }

  const slides: Slide[] = []
  const pageDefaults = config.defaults
  let inherited: SlideDirectives = {}
  let pageCounter = 0
  let hiddenCount = 0

  for (const { segment, chunks, ignoredMarkers, totalSteps } of parsed) {
    const slideDiagnostics: Diagnostic[] = []

    for (const marker of ignoredMarkers) {
      slideDiagnostics.push(
        createDiagnostic(
          'warning',
          'slot/ignored-marker',
          `第 ${marker.line} 行的 ::${marker.name}:: 位于代码块或注释内，不会作为槽位标记`,
          { line: marker.line },
        ),
      )
    }

    const nextInherited: SlideDirectives = { ...inherited }
    const merged = foldDirectives(pageDefaults, inherited, segment, nextInherited)
    inherited = nextInherited

    const directives = resolveDirectives(merged, config)

    if (segment.autoSplit) {
      slideDiagnostics.push(
        createDiagnostic(
          'info',
          'split/heading-divider',
          `本页由 headingDivider 自动切出：第 ${segment.autoSplit.line} 行的 ${'#'.repeat(segment.autoSplit.level)} ${segment.autoSplit.text}`,
          { line: segment.autoSplit.line },
        ),
      )
    }

    if (directives.hide) {
      hiddenCount += 1
      continue
    }

    if (!registry.has(directives.layout)) {
      slideDiagnostics.push(
        createDiagnostic(
          'warning',
          'layout/unknown',
          `布局 "${directives.layout}" 不存在，已回退到 default（可用：${registry
            .list()
            .map((layout) => layout.name)
            .join(' / ')}）`,
          { line: segment.startLine },
        ),
      )
    }

    const layout = registry.get(directives.layout)
    const notesBlocks = collectNotes(chunks)
    const notesHtml = notesBlocks
      .map((block) => renderTokens(containerInnerTokens(block)))
      .join('\n')

    const extracted = extractSlots({
      chunks,
      layout,
      render: renderTokens,
      renderBlock,
      meta: {
        author: config.author,
        subtitle: config.subtitle,
        date: config.date,
        image: directives.image,
      },
    })
    slideDiagnostics.push(...extracted.diagnostics)

    const gridStyle: Record<string, string> = {
      gridTemplateColumns: layout.grid.columns,
      gridTemplateRows: layout.grid.rows,
      gridTemplateAreas: layout.grid.areas.join(' '),
    }
    if (layout.grid.gap) gridStyle.gap = layout.grid.gap

    const layoutVars: Record<string, string> = {
      '--slide-padding': layout.padding ?? '72px 80px',
      '--slide-zoom': String(directives.zoom),
    }
    if (layout.contentAlign) layoutVars['--slide-content-align'] = layout.contentAlign
    if (layout.textAlign) layoutVars['--slide-text-align'] = layout.textAlign

    const mode = directives.paginate
    const increments = mode !== 'hold' && mode !== 'skip'
    const shows = mode !== false && mode !== 'skip'
    if (increments) pageCounter += 1
    const pageNumber = shows ? pageCounter : null

    const trailingNote = segment.trailingNote ?? ''
    const notesHtmlCombined = trailingNote
      ? `${notesHtml}${notesHtml ? '\n' : ''}${renderTokens(
          md.parse(trailingNote, {}) as unknown as MdToken[],
        )}`
      : notesHtml

    slides.push({
      number: slides.length + 1,
      pageNumber,
      startLine: segment.startLine,
      endLine: segment.endLine,
      raw: segment.raw,
      fullRaw: segment.fullRaw,
      directives,
      layoutName: layout.name,
      layoutLabel: layout.label,
      gridStyle,
      layoutVars,
      slots: extracted.slots,
      notes: stripTags(notesHtmlCombined),
      notesHtml: notesHtmlCombined,
      title:
        directives.title ||
        findSlideTitle(chunks) ||
        cleanFirstLine(segment.firstLine) ||
        `第 ${segment.number} 页`,
      headings: collectHeadings(chunks),
      totalSteps,
      diagnostics: slideDiagnostics,
    })
  }

  for (const slide of slides) {
    diagnostics.push(...slide.diagnostics.map((item) => ({ ...item, slide: slide.number })))
  }

  if (source.trim() !== '' && slides.length === 0 && hiddenCount === 0) {
    diagnostics.push(createDiagnostic('warning', 'deck/no-slides', '文档中没有可展示的幻灯片'))
  }

  return {
    config,
    configSources: resolved.sources,
    slides,
    diagnostics: sortDiagnostics(diagnostics),
    split,
    stats: {
      slides: slides.length,
      hidden: hiddenCount,
      lines: split.totalLines,
      bytes: new TextEncoder().encode(source).length,
      compileMs: Math.round((now() - startedAt) * 10) / 10,
      codes: codeCount,
      images: imageCount,
    },
    meta: {
      title:
        config.title || options.fileLabel?.replace(/\.(md|markdown)$/i, '') || '未命名演示',
      author: config.author,
      fileLabel: options.fileLabel ?? '',
    },
  }
}

function readHeadmatterData(source: string): Record<string, unknown> | null {
  const normalized = source.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
  const frontmatter = readFrontmatter(normalized.split('\n'))
  return frontmatter.found && !frontmatter.unclosed ? frontmatter.data : null
}
