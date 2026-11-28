import { describe, expect, it } from 'vitest'
import { compileDeck } from '../src/core/compile'

const options = { highlight: false }

describe('compileDeck · 编排', () => {
  it('two-cols 用 ::right:: 分栏，标题被单独抽出', async () => {
    const source = [
      '---',
      'theme: midnight',
      '---',
      '',
      '<!--',
      'layout: two-cols',
      '-->',
      '',
      '# 标题',
      '',
      '左侧内容',
      '',
      '::right::',
      '',
      '右侧内容',
    ].join('\n')

    const deck = await compileDeck(source, options)
    const slide = deck.slides[0]

    expect(deck.slides).toHaveLength(1)
    expect(slide.layoutName).toBe('two-cols')
    expect(slide.slots.map((slot) => slot.key)).toEqual(['title', 'left', 'right'])
    expect(slide.slots.find((slot) => slot.key === 'left')?.html).toContain('左侧内容')
    expect(slide.slots.find((slot) => slot.key === 'right')?.html).toContain('右侧内容')
  })

  it('指令向后级联，_ 前缀只作用于本页', async () => {
    const source = [
      '<!--',
      'footer: 第一章',
      '-->',
      '',
      '# A',
      '',
      '---',
      '',
      '# B',
      '',
      '---',
      '',
      '<!--',
      '_footer:',
      '-->',
      '',
      '# C',
    ].join('\n')

    const deck = await compileDeck(source, options)
    expect(deck.slides.map((slide) => slide.directives.footer)).toEqual(['第一章', '第一章', ''])
  })

  it('class 也会继承', async () => {
    const source = ['<!--', 'class: chapter', '-->', '', '# A', '', '---', '', '# B'].join('\n')
    const deck = await compileDeck(source, options)
    expect(deck.slides.map((slide) => slide.directives.class)).toEqual(['chapter', 'chapter'])
  })

  it('layout 不继承，第二页回到 default', async () => {
    const source = ['<!--', 'layout: center', '-->', '', '# A', '', '---', '', '# B'].join('\n')
    const deck = await compileDeck(source, options)
    expect(deck.slides.map((slide) => slide.layoutName)).toEqual(['center', 'default'])
  })

  it('paginate: skip 不显示也不递增页码', async () => {
    const source = [
      '---',
      'paginate: true',
      '---',
      '',
      '<!--',
      '_paginate: skip',
      '-->',
      '',
      '# 封面',
      '',
      '---',
      '',
      '# 第二页',
    ].join('\n')

    const deck = await compileDeck(source, options)
    expect(deck.slides[0].pageNumber).toBeNull()
    expect(deck.slides[1].pageNumber).toBe(1)
  })

  it('_paginate: hold 只影响本页：显示页码但不递增', async () => {
    const source = [
      '---',
      'paginate: true',
      '---',
      '',
      '# 第一页',
      '',
      '---',
      '',
      '<!--',
      '_paginate: hold',
      '-->',
      '',
      '# 第二页',
      '',
      '---',
      '',
      '# 第三页',
    ].join('\n')

    const deck = await compileDeck(source, options)
    expect(deck.slides.map((slide) => slide.pageNumber)).toEqual([1, 1, 2])
  })

  it('不带下划线的 paginate: hold 会向后级联', async () => {
    const source = [
      '---',
      'paginate: true',
      '---',
      '',
      '# 第一页',
      '',
      '---',
      '',
      '<!--',
      'paginate: hold',
      '-->',
      '',
      '# 第二页',
      '',
      '---',
      '',
      '# 第三页',
    ].join('\n')

    const deck = await compileDeck(source, options)
    expect(deck.slides.map((slide) => slide.pageNumber)).toEqual([1, 1, 1])
  })

  it('hide 的页面被跳过', async () => {
    const source = ['# A', '', '---', '', '<!--', 'hide: true', '-->', '', '# B'].join('\n')
    const deck = await compileDeck(source, options)

    expect(deck.slides).toHaveLength(1)
    expect(deck.stats.hidden).toBe(1)
  })

  it('::: left / ::: right 容器等价于同名槽位', async () => {
    const source = [
      '<!--',
      'layout: two-cols',
      '-->',
      '',
      '# 标题',
      '',
      '::: left',
      '左侧',
      ':::',
      '',
      '::: right',
      '右侧',
      ':::',
    ].join('\n')

    const deck = await compileDeck(source, options)
    const slide = deck.slides[0]
    const left = slide.slots.find((slot) => slot.key === 'left')
    const right = slide.slots.find((slot) => slot.key === 'right')

    expect(left?.html).toContain('左侧')
    expect(right?.html).toContain('右侧')
    expect(slide.notes).not.toContain('左侧')
  })

  it('::: notes 不进入正文，进入演讲者备注', async () => {
    const source = ['# A', '', '正文', '', '::: notes', '讲这里要停顿', ':::'].join('\n')
    const deck = await compileDeck(source, options)
    const html = deck.slides[0].slots.map((slot) => slot.html).join('')

    expect(deck.slides[0].notes).toContain('讲这里要停顿')
    expect(html).not.toContain('讲这里要停顿')
  })

  it('页末注释同样进入备注', async () => {
    const source = ['# A', '', '正文', '', '<!-- 记得看观众 -->'].join('\n')
    const deck = await compileDeck(source, options)
    expect(deck.slides[0].notes).toContain('记得看观众')
  })
})

describe('compileDeck · 诊断与降级', () => {
  it('未找到 H1 时回退到第一个标题并给出提示', async () => {
    const deck = await compileDeck('## 只有二级标题', options)
    expect(deck.slides[0].title).toBe('只有二级标题')
    expect(deck.slides[0].diagnostics.some((item) => item.code === 'layout/title-fallback')).toBe(
      true,
    )
  })

  it('未知布局回退 default 并告警', async () => {
    const source = ['<!--', 'layout: nope', '-->', '', '# A'].join('\n')
    const deck = await compileDeck(source, options)

    expect(deck.slides[0].layoutName).toBe('default')
    expect(deck.diagnostics.some((item) => item.code === 'layout/unknown')).toBe(true)
  })

  it('一页只有 YAML 时提示可能是写错位置的 frontmatter', async () => {
    const source = ['# A', '', '---', '', 'layout: center', '', '---', '', '# B'].join('\n')
    const deck = await compileDeck(source, options)
    expect(deck.diagnostics.some((item) => item.code === 'split/raw-frontmatter')).toBe(true)
  })

  it('deck.config.json 可以覆盖 theme 并注入自定义布局', async () => {
    const source = ['<!--', 'layout: sidebar', '-->', '', '# A', '', '::side::', '', '侧边'].join('\n')
    const deck = await compileDeck(source, {
      ...options,
      fileConfig: {
        theme: 'paper',
        layouts: [
          {
            name: 'sidebar',
            label: '侧栏',
            grid: {
              columns: '0.3fr 0.7fr',
              rows: 'auto 1fr',
              areas: ['"title title"', '"side body"'],
              gap: '32px',
            },
            slots: [
              { key: 'title', area: 'title', select: { kind: 'title' } },
              { key: 'side', area: 'side', select: { kind: 'slot', name: 'side' } },
              { key: 'body', area: 'body', select: { kind: 'body' } },
            ],
          },
        ],
      },
    })

    expect(deck.config.theme).toBe('paper')
    expect(deck.slides[0].layoutName).toBe('sidebar')
    expect(deck.slides[0].slots.find((slot) => slot.key === 'side')?.html).toContain('侧边')
  })
})
