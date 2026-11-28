import { describe, expect, it } from 'vitest'
import { resolveDeckConfig } from '../src/core/config'

describe('resolveDeckConfig', () => {
  it('按 frontmatter < 文件配置 < 面板 的顺序覆盖', () => {
    const { config, sources } = resolveDeckConfig([
      { source: 'frontmatter', data: { theme: 'aurora', canvasWidth: 1400 } },
      { source: 'file', data: { theme: 'paper' } },
      { source: 'panel', data: { theme: 'minimal' } },
    ])

    expect(config.theme).toBe('minimal')
    expect(config.canvasWidth).toBe(1400)
    expect(sources.theme).toBe('panel')
    expect(sources.canvasWidth).toBe('frontmatter')
  })

  it('非法值不抛错，回退默认并给出诊断', () => {
    const { config, diagnostics } = resolveDeckConfig([
      { source: 'frontmatter', data: { theme: 'nope', aspectRatio: '21/9', canvasWidth: 99999 } },
    ])

    expect(config.theme).toBe('midnight')
    expect(config.aspectRatio).toBe('16/9')
    expect(config.canvasWidth).toBe(2560)
    expect(diagnostics.map((item) => item.code)).toEqual(
      expect.arrayContaining(['config/bad-theme', 'config/bad-ratio']),
    )
  })

  it('归一化 headingDivider', () => {
    expect(resolveDeckConfig([{ source: 'frontmatter', data: { headingDivider: 2 } }]).config.headingDivider).toEqual([2])
    expect(resolveDeckConfig([{ source: 'frontmatter', data: { headingDivider: [2, 1, 2] } }]).config.headingDivider).toEqual([1, 2])
    expect(resolveDeckConfig([{ source: 'frontmatter', data: { headingDivider: 0 } }]).config.headingDivider).toEqual([])
    expect(resolveDeckConfig([{ source: 'frontmatter', data: { headingDivider: 9 } }]).config.headingDivider).toEqual([])
  })

  it('themeConfig 合并且只保留标量', () => {
    const { config } = resolveDeckConfig([
      { source: 'frontmatter', data: { themeConfig: { accent: '#fff', radius: 12, bad: { x: 1 } } } },
    ])
    expect(config.themeConfig).toEqual({ accent: '#fff', radius: '12' })
  })

  it('defaults 作为页面指令默认值被接受', () => {
    const { config, diagnostics } = resolveDeckConfig([
      { source: 'frontmatter', data: { defaults: { layout: 'center', transition: 'fade' } } },
    ])
    expect(config.defaults).toEqual({ layout: 'center', transition: 'fade' })
    expect(diagnostics.filter((item) => item.level === 'warning')).toHaveLength(0)
  })
})
