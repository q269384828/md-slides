import { describe, expect, it } from 'vitest'
import { parseDirectiveComment } from '../src/core/directives'
import { splitSlotChunks } from '../src/core/slots'

describe('parseDirectiveComment', () => {
  it('识别 _ 前缀为 spot，并去掉下划线', () => {
    const result = parseDirectiveComment('layout: two-cols\n_class: lead', 10)
    expect(result.matched).toBe(true)
    expect(result.values).toEqual({ layout: 'two-cols', class: 'lead' })
    expect(result.spotKeys).toEqual(['class'])
  })

  it('全是未知键时不视为指令块', () => {
    const result = parseDirectiveComment('foo: bar', 3)
    expect(result.matched).toBe(false)
  })

  it('已知键 + 未知键：保留已知，未知给出警告', () => {
    const result = parseDirectiveComment('layout: center\nfoo: bar', 1)
    expect(result.matched).toBe(true)
    expect(result.values).toEqual({ layout: 'center' })
    expect(result.diagnostics.some((item) => item.code === 'directive/invalid')).toBe(true)
  })

  it('paginate 支持 hold / skip', () => {
    expect(parseDirectiveComment('paginate: hold', 1).values.paginate).toBe('hold')
    expect(parseDirectiveComment('paginate: skip', 1).values.paginate).toBe('skip')
    expect(parseDirectiveComment('paginate: maybe', 1).matched).toBe(false)
  })
})

describe('splitSlotChunks', () => {
  it('按 ::name:: 切段，默认段名为 default', () => {
    const source = ['# 标题', '', '左侧', '', '::right::', '', '右侧'].join('\n')
    const { chunks } = splitSlotChunks(source, 1)

    expect(chunks.map((chunk) => chunk.name)).toEqual(['default', 'right'])
    expect(chunks[0].text).toContain('左侧')
    expect(chunks[1].text).toContain('右侧')
  })

  it('代码块内的 ::right:: 不生效', () => {
    const source = ['```md', '::right::', '```', '', '::right::', '内容'].join('\n')
    const { chunks, ignored } = splitSlotChunks(source, 1)

    expect(chunks.map((chunk) => chunk.name)).toEqual(['default', 'right'])
    expect(ignored).toHaveLength(1)
    expect(ignored[0].line).toBe(2)
  })

  it('同名槽位多次出现会被合并为同一段', () => {
    const source = ['a', '::right::', 'b', '::left::', 'c'].join('\n')
    const { chunks } = splitSlotChunks(source, 1)
    expect(chunks.map((chunk) => chunk.name)).toEqual(['default', 'right', 'left'])
  })
})
