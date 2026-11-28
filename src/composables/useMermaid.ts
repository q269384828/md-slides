import { onBeforeUnmount } from 'vue'

interface MermaidApi {
  initialize: (config: Record<string, unknown>) => void
  render: (id: string, text: string) => Promise<{ svg: string }>
}

let apiPromise: Promise<MermaidApi> | null = null
let counter = 0

function loadMermaid(): Promise<MermaidApi> {
  apiPromise ??= import('mermaid').then((mod) => {
    const mermaid = mod.default as unknown as MermaidApi
    mermaid.initialize({
      startOnLoad: false,
      securityLevel: 'strict',
      theme: 'dark',
      fontFamily: 'Inter, "Microsoft YaHei", sans-serif',
      flowchart: { curve: 'basis' },
    })
    return mermaid
  })
  return apiPromise
}

/**
 * Mermaid 在 DOM 上异步替换：编译内核只留一个 `.mermaid-block` 占位，
 * 这样 markdown → html 的过程保持纯函数、可测试。
 */
export function useMermaid() {
  let cancelled = false

  async function renderAll(root: HTMLElement | null): Promise<void> {
    if (!root) return
    const blocks = Array.from(
      root.querySelectorAll<HTMLElement>('.mermaid-block:not([data-rendered])'),
    )
    if (blocks.length === 0) return

    let mermaid: MermaidApi
    try {
      mermaid = await loadMermaid()
    } catch {
      return
    }
    if (cancelled) return

    for (const block of blocks) {
      const source = block.querySelector('.mermaid-src')?.textContent ?? ''
      if (source.trim() === '') continue
      counter += 1
      try {
        const { svg } = await mermaid.render(`md-mermaid-${counter}`, source)
        if (cancelled) return
        block.innerHTML = svg
        block.dataset.rendered = '1'
      } catch {
        if (cancelled) return
        block.dataset.error = '1'
        block.dataset.rendered = '1'
      }
    }
  }

  onBeforeUnmount(() => {
    cancelled = true
  })

  return { renderAll }
}
