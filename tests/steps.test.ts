import { describe, expect, it } from 'vitest'
import { compileDeck } from '../src/core/compile'

const options = { highlight: false }

function htmlOf(slots: Array<{ html: string }>): string {
  return slots.map((slot) => slot.html).join('')
}

describe('渐进显示 · ::: steps', () => {
  it('单一列表按条目分步，步骤号落在 <li> 上', async () => {
    const source = ['# 标题', '', '::: steps', '- 第一条', '- 第二条', '- 第三条', ':::'].join('\n')
    const deck = await compileDeck(source, options)
    const html = htmlOf(deck.slides[0].slots)

    expect(deck.slides[0].totalSteps).toBe(3)
    expect(html).toContain('data-step="1"')
    expect(html).toContain('data-step="3"')
    expect(html).not.toContain('md-block--steps')
    // 列表外壳仍然渲染
    expect(html).toContain('<ul>')
  })

  it('多个顶层块各算一步，并包一层 .step', async () => {
    const source = ['# 标题', '', '::: steps', '第一段', '', '第二段', ':::'].join('\n')
    const deck = await compileDeck(source, options)
    const html = htmlOf(deck.slides[0].slots)

    expect(deck.slides[0].totalSteps).toBe(2)
    expect(html).toContain('<div class="step" data-step="1">')
    expect(html).toContain('<div class="step" data-step="2">')
  })

  it('没有分步时 totalSteps 为 0', async () => {
    const deck = await compileDeck('# 标题\n\n普通内容', options)
    expect(deck.slides[0].totalSteps).toBe(0)
  })
})

describe('渐进显示 · <!-- step -->', () => {
  it('手动分界会递增步骤，且注释本身不渲染', async () => {
    const source = ['# 标题', '', '先给结论', '', '<!-- step -->', '', '再给推导'].join('\n')
    const deck = await compileDeck(source, options)
    const html = htmlOf(deck.slides[0].slots)

    expect(deck.slides[0].totalSteps).toBe(1)
    expect(html).toContain('data-step="1"')
    expect(html).not.toContain('<!-- step -->')
  })

  it('与 ::: steps 混用时编号连续', async () => {
    const source = [
      '# 标题',
      '',
      '::: steps',
      '- a',
      '- b',
      ':::',
      '',
      '<!-- step -->',
      '',
      '再来一段',
    ].join('\n')
    const deck = await compileDeck(source, options)
    expect(deck.slides[0].totalSteps).toBe(3)
  })

  it('编号跨 ::right:: 槽位连续', async () => {
    const source = [
      '<!--',
      'layout: two-cols',
      '-->',
      '',
      '# 标题',
      '',
      '左侧',
      '',
      '<!-- step -->',
      '',
      '左侧第二段',
      '',
      '::right::',
      '',
      '右侧',
      '',
      '<!-- step -->',
      '',
      '右侧第二段',
    ].join('\n')

    const deck = await compileDeck(source, options)
    const left = deck.slides[0].slots.find((slot) => slot.key === 'left')?.html ?? ''
    const right = deck.slides[0].slots.find((slot) => slot.key === 'right')?.html ?? ''

    expect(deck.slides[0].totalSteps).toBe(2)
    expect(left).toContain('data-step="1"')
    expect(right).toContain('data-step="2"')
    // 标记之前的内容不分步，始终可见
    expect(left).not.toContain('data-step="0"')
  })
})
