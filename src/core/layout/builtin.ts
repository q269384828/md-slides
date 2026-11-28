import type { LayoutDefinition } from './types'

/**
 * 内置布局表。新增布局 = 往这里加一个对象（或让用户在 deck.config.json 里加），
 * 不需要写任何组件代码。布局词汇与 Slidev 保持一致，降低迁移成本。
 */
export const BUILTIN_LAYOUTS: LayoutDefinition[] = [
  {
    name: 'default',
    label: '标准页',
    description: '标题在顶部，正文占满剩余空间',
    grid: { columns: '1fr', rows: 'auto 1fr', areas: ['"title"', '"body"'], gap: '24px' },
    padding: '72px 80px',
    slots: [
      { key: 'title', area: 'title', select: { kind: 'title' }, empty: 'skip' },
      { key: 'body', area: 'body', select: { kind: 'body' } },
    ],
  },
  {
    name: 'center',
    label: '居中',
    description: '内容水平垂直居中，适合金句与单点强调',
    grid: { columns: '1fr', rows: 'auto auto', areas: ['"title"', '"body"'], gap: '28px' },
    padding: '96px 112px',
    contentAlign: 'center',
    textAlign: 'center',
    slots: [
      { key: 'title', area: 'title', select: { kind: 'title' }, empty: 'skip' },
      { key: 'body', area: 'body', select: { kind: 'body' } },
    ],
  },
  {
    name: 'cover',
    label: '封面',
    description: '大标题 + 副标题 + 作者',
    grid: {
      columns: '1fr',
      rows: 'auto auto auto auto',
      areas: ['"title"', '"subtitle"', '"body"', '"meta"'],
      gap: '20px',
    },
    padding: '104px 112px',
    contentAlign: 'center',
    slots: [
      { key: 'title', area: 'title', select: { kind: 'title' } },
      {
        key: 'subtitle',
        area: 'subtitle',
        select: [{ kind: 'heading', level: 2 }, { kind: 'meta', key: 'subtitle' }],
        empty: 'skip',
      },
      { key: 'body', area: 'body', select: { kind: 'slot', name: 'default' }, empty: 'skip' },
      { key: 'meta', area: 'meta', select: { kind: 'meta', key: 'author' }, empty: 'skip' },
    ],
  },
  {
    name: 'intro',
    label: '介绍页',
    description: '标题 + 一段介绍 + 作者',
    grid: {
      columns: '1fr',
      rows: 'auto auto 1fr auto',
      areas: ['"title"', '"subtitle"', '"body"', '"meta"'],
      gap: '24px',
    },
    padding: '96px 104px',
    slots: [
      { key: 'title', area: 'title', select: { kind: 'title' } },
      { key: 'subtitle', area: 'subtitle', select: { kind: 'meta', key: 'subtitle' }, empty: 'skip' },
      { key: 'body', area: 'body', select: { kind: 'slot', name: 'default' }, empty: 'skip' },
      { key: 'meta', area: 'meta', select: { kind: 'meta', key: 'author' }, empty: 'skip' },
    ],
  },
  {
    name: 'section',
    label: '章节',
    description: '章节分隔页，超大标题',
    grid: { columns: '1fr', rows: 'auto auto', areas: ['"title"', '"body"'], gap: '20px' },
    padding: '0 112px',
    contentAlign: 'center',
    slots: [
      { key: 'title', area: 'title', select: { kind: 'title' } },
      { key: 'body', area: 'body', select: { kind: 'slot', name: 'default' }, empty: 'skip' },
    ],
  },
  {
    name: 'quote',
    label: '引言',
    description: '居中的大字引用',
    grid: { columns: '1fr', rows: 'auto', areas: ['"quote"'] },
    padding: '120px 140px',
    contentAlign: 'center',
    textAlign: 'center',
    slots: [
      {
        key: 'quote',
        area: 'quote',
        select: [{ kind: 'quote' }, { kind: 'slot', name: 'default' }],
      },
    ],
  },
  {
    name: 'fact',
    label: '数字',
    description: '超大数字 + 一句解释',
    grid: { columns: '1fr', rows: 'auto auto', areas: ['"title"', '"body"'], gap: '16px' },
    padding: '0 112px',
    contentAlign: 'center',
    textAlign: 'center',
    slots: [
      { key: 'title', area: 'title', select: { kind: 'title' } },
      { key: 'body', area: 'body', select: { kind: 'slot', name: 'default' }, empty: 'skip' },
    ],
  },
  {
    name: 'statement',
    label: '断言',
    description: '一句话占满整页',
    grid: { columns: '1fr', rows: 'auto', areas: ['"body"'] },
    padding: '0 120px',
    contentAlign: 'center',
    textAlign: 'center',
    slots: [{ key: 'body', area: 'body', select: { kind: 'body' } }],
  },
  {
    name: 'end',
    label: '结束页',
    description: '结束页，可放联系方式',
    grid: { columns: '1fr', rows: 'auto auto', areas: ['"title"', '"body"'], gap: '24px' },
    padding: '0 112px',
    contentAlign: 'center',
    textAlign: 'center',
    slots: [
      { key: 'title', area: 'title', select: { kind: 'title' } },
      { key: 'body', area: 'body', select: { kind: 'slot', name: 'default' }, empty: 'skip' },
    ],
  },
  {
    name: 'full',
    label: '满版',
    description: '无边距，交给作者自己排版',
    grid: { columns: '1fr', rows: '1fr', areas: ['"body"'] },
    padding: '0',
    slots: [{ key: 'body', area: 'body', select: { kind: 'body' } }],
  },
  {
    name: 'none',
    label: '无样式',
    description: '不套用任何布局样式，逃生舱',
    grid: { columns: '1fr', rows: '1fr', areas: ['"body"'] },
    padding: '0',
    slots: [{ key: 'body', area: 'body', select: { kind: 'body' } }],
  },
  {
    name: 'two-cols',
    label: '左右两栏',
    description: '默认槽位在左，::right:: 在右',
    grid: {
      columns: '1fr 1fr',
      rows: 'auto 1fr',
      areas: ['"title title"', '"left right"'],
      gap: '48px',
    },
    padding: '72px 80px',
    slots: [
      { key: 'title', area: 'title', select: { kind: 'title' }, empty: 'skip' },
      { key: 'left', area: 'left', select: { kind: 'slot', name: 'default' }, empty: 'skip' },
      { key: 'right', area: 'right', select: { kind: 'slot', name: 'right' }, empty: 'skip' },
    ],
    fallback: { distribute: ['left', 'right'] },
  },
  {
    name: 'two-cols-header',
    label: '通栏 + 两栏',
    description: '默认槽位通栏，::left:: 与 ::right:: 在下方分栏',
    grid: {
      columns: '1fr 1fr',
      rows: 'auto 1fr',
      areas: ['"top top"', '"left right"'],
      gap: '32px 48px',
    },
    padding: '64px 72px',
    slots: [
      { key: 'top', area: 'top', select: { kind: 'slot', name: 'default' }, empty: 'skip' },
      { key: 'left', area: 'left', select: { kind: 'slot', name: 'left' }, empty: 'skip' },
      { key: 'right', area: 'right', select: { kind: 'slot', name: 'right' }, empty: 'skip' },
    ],
  },
  {
    name: 'image-right',
    label: '图右文左',
    description: '左侧正文，右侧图片（::media:: 或 image: 字段）',
    grid: {
      columns: '1.15fr 0.85fr',
      rows: 'auto 1fr',
      areas: ['"title title"', '"body media"'],
      gap: '40px',
    },
    padding: '72px 80px',
    slots: [
      { key: 'title', area: 'title', select: { kind: 'title' }, empty: 'skip' },
      { key: 'body', area: 'body', select: { kind: 'slot', name: 'default' } },
      {
        key: 'media',
        area: 'media',
        select: [
          { kind: 'slot', name: 'media' },
          { kind: 'meta', key: 'image' },
          { kind: 'image' },
        ],
        empty: 'skip',
      },
    ],
  },
  {
    name: 'image-left',
    label: '图左文右',
    description: '左侧图片，右侧正文',
    grid: {
      columns: '0.85fr 1.15fr',
      rows: 'auto 1fr',
      areas: ['"title title"', '"media body"'],
      gap: '40px',
    },
    padding: '72px 80px',
    slots: [
      { key: 'title', area: 'title', select: { kind: 'title' }, empty: 'skip' },
      {
        key: 'media',
        area: 'media',
        select: [
          { kind: 'slot', name: 'media' },
          { kind: 'meta', key: 'image' },
          { kind: 'image' },
        ],
        empty: 'skip',
      },
      { key: 'body', area: 'body', select: { kind: 'slot', name: 'default' } },
    ],
  },
  {
    name: 'image',
    label: '整页图片',
    description: '图片作为主体内容',
    grid: { columns: '1fr', rows: '1fr', areas: ['"media"'] },
    padding: '0',
    slots: [
      {
        key: 'media',
        area: 'media',
        select: [
          { kind: 'slot', name: 'media' },
          { kind: 'meta', key: 'image' },
          { kind: 'image' },
        ],
      },
    ],
  },
  {
    name: 'full-image',
    label: '全图',
    description: '整页图片 + 底部说明',
    grid: { columns: '1fr', rows: '1fr auto', areas: ['"media"', '"caption"'], gap: '0px' },
    padding: '0',
    slots: [
      {
        key: 'media',
        area: 'media',
        select: [{ kind: 'slot', name: 'media' }, { kind: 'meta', key: 'image' }, { kind: 'image' }],
      },
      { key: 'caption', area: 'caption', select: { kind: 'slot', name: 'default' }, empty: 'skip' },
    ],
  },
]

export const BUILTIN_LAYOUT_NAMES = BUILTIN_LAYOUTS.map((layout) => layout.name)

export function getBuiltinLayout(name: string): LayoutDefinition | undefined {
  return BUILTIN_LAYOUTS.find((layout) => layout.name === name)
}
