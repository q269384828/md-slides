import { containerInnerTokens, toBlocks, type TokenBlock } from './layout/extract'

const STEP_COMMENT_RE = /^\s*<!--\s*step\s*-->\s*$/
const NOTES_CONTAINER = 'notes'

export interface ExpandStepsResult {
  blocks: TokenBlock[]
  /** 本页最大步骤号；0 表示没有分步 */
  totalSteps: number
}

function markStep(token: { attrs: Array<[string, string]> | null }, step: number): void {
  token.attrs = [...(token.attrs ?? []), ['data-step', String(step)]]
}

/**
 * 把 `::: steps` 容器展开成普通块并打上步骤号，同时处理 `<!-- step -->` 手动分界。
 * 编号跨槽位连续，因此 `::right::` 里的内容会接着左栏继续编号（ADR-0021）。
 */
export function expandSteps(blocks: TokenBlock[], startStep = 0): ExpandStepsResult {
  let step = startStep
  /** 大于 0 时，其后的普通块都归入该步；由 `<!-- step -->` 设置 */
  let manual = 0
  const out: TokenBlock[] = []

  for (const block of blocks) {
    if (block.kind === 'container' && block.containerName === NOTES_CONTAINER) {
      out.push(block)
      continue
    }

    const first = block.tokens[0]
    if (block.kind === 'html' && first && STEP_COMMENT_RE.test(first.content)) {
      step += 1
      manual = step
      continue
    }

    if (block.kind === 'container' && block.containerName === 'steps') {
      const inner = toBlocks(containerInnerTokens(block))
      const only = inner.length === 1 ? inner[0] : null

      // 单一列表：逐项分步，步骤号落在 <li> 上（列表本身始终可见，避免标记消失）
      if (only && only.kind === 'list') {
        const levels = only.tokens
          .filter((token) => token.type === 'list_item_open')
          .map((token) => token.level)
        const topLevel = levels.length > 0 ? Math.min(...levels) : -1

        for (const token of only.tokens) {
          if (token.type === 'list_item_open' && token.level === topLevel) {
            step += 1
            markStep(token, step)
          }
        }
        out.push(only)
        continue
      }

      // 其余情况：每个顶层块一步
      for (const child of inner) {
        step += 1
        out.push({ ...child, step })
      }
      continue
    }

    out.push(manual > 0 ? { ...block, step: manual } : block)
  }

  return { blocks: out, totalSteps: step }
}
