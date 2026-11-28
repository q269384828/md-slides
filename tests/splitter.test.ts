import { describe, expect, it } from 'vitest'
import { splitDeck } from '../src/core/splitter'

describe('splitDeck · 基础分页', () => {
  it('按独占一行的 --- 切页，并保留行号', () => {
    const source = ['---', 'theme: midnight', '---', '', '# A', '', '---', '', '# B'].join('\n')
    const result = splitDeck(source)

    expect(result.segments).toHaveLength(2)
    expect(result.segments[0].raw).toBe('# A')
    expect(result.segments[0].contentLine).toBe(5)
    expect(result.segments[1].raw).toBe('# B')
    expect(result.segments[1].contentLine).toBe(9)
    expect(result.frontmatter?.data.theme).toBe('midnight')
  })

  it('支持 <!-- slide --> 分页', () => {
    const result = splitDeck('# A\n\n<!-- slide -->\n\n# B')
    expect(result.segments).toHaveLength(2)
    expect(result.segments[0].raw).toBe('# A')
    expect(result.segments[1].raw).toBe('# B')
  })

  it('4 个以上连字符同样视为分页符', () => {
    const result = splitDeck('# A\n\n----\n\n# B')
    expect(result.segments).toHaveLength(2)
  })
})

describe('splitDeck · 不误切', () => {
  it('代码块内的 --- 不切页，并记录原因', () => {
    const source = ['# A', '', '```yaml', 'a: 1', '---', 'b: 2', '```', '', '---', '', '# B'].join(
      '\n',
    )
    const result = splitDeck(source)

    expect(result.segments).toHaveLength(2)
    const skipped = result.separators.filter((item) => item.reason === 'in-fence')
    expect(skipped).toHaveLength(1)
    expect(skipped[0].line).toBe(5)
  })

  it('多行 HTML 注释内的 --- 不切页', () => {
    const source = ['# A', '', '<!--', '---', '-->', '', '---', '', '# B'].join('\n')
    const result = splitDeck(source)
    expect(result.segments).toHaveLength(2)
    expect(result.separators.some((item) => item.reason === 'in-comment')).toBe(true)
  })

  it('frontmatter 内部的 --- 记录为 frontmatter 而不是分页', () => {
    const source = ['---', 'title: x', '---', '', '# A'].join('\n')
    const result = splitDeck(source)
    expect(result.segments).toHaveLength(1)
    const fmSeparators = result.separators.filter((item) => item.reason === 'frontmatter')
    expect(fmSeparators.map((item) => item.line)).toEqual([1, 3])
  })
})

describe('splitDeck · 页首指令与页末备注', () => {
  it('解析 HTML 注释指令并支持 _ 前缀标记 spot', () => {
    const source = ['<!--', 'layout: two-cols', '_class: lead', '-->', '', '# A'].join('\n')
    const result = splitDeck(source)

    expect(result.segments[0].raw).toBe('# A')
    expect(result.segments[0].rawDirectives.layout).toBe('two-cols')
    expect(result.segments[0].rawDirectives.class).toBe('lead')
    expect(result.segments[0].spotKeys).toEqual(['class'])
  })

  it('普通注释不会被当成指令', () => {
    const source = ['<!-- 待补充 -->', '', '# A'].join('\n')
    const result = splitDeck(source)

    expect(result.segments[0].rawDirectives).toEqual({})
    expect(result.segments[0].raw).toContain('待补充')
  })

  it('页末注释被提取为演讲者备注', () => {
    const source = ['# A', '', '正文', '', '<!--', '这里是备注', '-->'].join('\n')
    const result = splitDeck(source)

    expect(result.segments[0].trailingNote).toBe('这里是备注')
    expect(result.segments[0].raw).toBe('# A\n\n正文')
  })

  it('指令块不会被误当成备注', () => {
    const source = ['<!--', 'layout: center', '-->', '', '# A'].join('\n')
    const result = splitDeck(source)
    expect(result.segments[0].trailingNote).toBeUndefined()
  })

  it('行内代码里的 <!-- --> 不会被误当成页末备注', () => {
    const source = ['# A', '', '这一步用 `<!-- step -->` 手动分界。'].join('\n')
    const result = splitDeck(source)

    expect(result.segments[0].trailingNote).toBeUndefined()
    expect(result.segments[0].raw).toContain('手动分界')
  })
})

describe('splitDeck · headingDivider', () => {
  it('按 H1/H2 自动分页，且不产生开头空页', () => {
    const source = ['# A', '', 'text', '', '## B', '', 'more'].join('\n')
    const result = splitDeck(source, { headingDivider: [1, 2] })

    expect(result.segments).toHaveLength(2)
    expect(result.segments[0].raw).toContain('# A')
    expect(result.segments[1].raw).toContain('## B')
    expect(result.autoSplits).toHaveLength(2)
    expect(result.segments[1].autoSplit).toEqual({ line: 5, level: 2, text: 'B' })
  })

  it('关闭时不按标题切分', () => {
    const source = ['# A', '', 'text', '', '## B'].join('\n')
    const result = splitDeck(source, { headingDivider: [] })
    expect(result.segments).toHaveLength(1)
  })
})
