const SLOT_MARKER_RE = /^::([A-Za-z0-9_-]+)::$/
const FENCE_OPEN_RE = /^(`{3,}|~{3,})/
const FENCE_CLOSE_RE = /^(`{3,}|~{3,})\s*$/

export interface SlotChunkSource {
  name: string
  text: string
  /** 1-based 行号 */
  line: number
}

export interface SlotSplitResult {
  chunks: SlotChunkSource[]
  /** 出现在代码块/注释里的伪标记，只用于提示 */
  ignored: Array<{ line: number; name: string }>
}

/**
 * 按 `::name::` 把一页内容切成若干槽位段。
 * 两冒号是槽位，三冒号留给 `::: tip` 这类语义容器，两者不冲突（ADR-0017）。
 */
export function splitSlotChunks(source: string, baseLine: number): SlotSplitResult {
  const lines = source.split('\n')
  const chunks: SlotChunkSource[] = []
  const ignored: SlotSplitResult['ignored'] = []

  let currentName = 'default'
  let currentLine = baseLine
  let buffer: string[] = []

  let fence: { char: string; length: number } | null = null
  let inComment = false

  const flush = (): void => {
    chunks.push({ name: currentName, text: buffer.join('\n').trim(), line: currentLine })
    buffer = []
  }

  for (const [index, raw] of lines.entries()) {
    const lineNo = baseLine + index
    const line = raw.trim()

    if (fence) {
      const close = FENCE_CLOSE_RE.exec(line)
      if (close && close[1][0] === fence.char && close[1].length >= fence.length) fence = null
      const marker = SLOT_MARKER_RE.exec(line)
      if (marker) ignored.push({ line: lineNo, name: marker[1] })
      buffer.push(raw)
      continue
    }

    if (inComment) {
      if (line.includes('-->')) inComment = false
      const marker = SLOT_MARKER_RE.exec(line)
      if (marker) ignored.push({ line: lineNo, name: marker[1] })
      buffer.push(raw)
      continue
    }

    const fenceOpen = FENCE_OPEN_RE.exec(line)
    if (fenceOpen) {
      fence = { char: fenceOpen[1][0], length: fenceOpen[1].length }
      buffer.push(raw)
      continue
    }

    if (line.startsWith('<!--') && !line.includes('-->')) {
      inComment = true
      buffer.push(raw)
      continue
    }

    const marker = SLOT_MARKER_RE.exec(line)
    if (marker) {
      flush()
      currentName = marker[1]
      currentLine = lineNo + 1
      continue
    }

    buffer.push(raw)
  }

  flush()

  return { chunks, ignored }
}
