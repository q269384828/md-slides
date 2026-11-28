/**
 * Shiki 细粒度加载：只把实际用到的语言与主题打成异步 chunk，
 * 避免把全部语法定义塞进主包。
 */

export type ShikiTheme = 'github-dark' | 'github-light'

export interface HighlighterLike {
  codeToHtml: (code: string, options: { lang: string; theme: string }) => string
  loadLanguage: (lang: unknown) => Promise<void>
}

const LANG_ALIASES: Record<string, string> = {
  js: 'javascript',
  mjs: 'javascript',
  cjs: 'javascript',
  ts: 'typescript',
  sh: 'bash',
  shell: 'bash',
  zsh: 'bash',
  console: 'bash',
  py: 'python',
  rb: 'ruby',
  yml: 'yaml',
  md: 'markdown',
  dockerfile: 'docker',
  makefile: 'make',
  'c++': 'cpp',
  'c#': 'csharp',
}

const LANG_MODULES: Record<string, () => Promise<unknown>> = {
  javascript: () => import('shiki/langs/javascript.mjs'),
  typescript: () => import('shiki/langs/typescript.mjs'),
  jsx: () => import('shiki/langs/jsx.mjs'),
  tsx: () => import('shiki/langs/tsx.mjs'),
  json: () => import('shiki/langs/json.mjs'),
  jsonc: () => import('shiki/langs/jsonc.mjs'),
  vue: () => import('shiki/langs/vue.mjs'),
  html: () => import('shiki/langs/html.mjs'),
  css: () => import('shiki/langs/css.mjs'),
  scss: () => import('shiki/langs/scss.mjs'),
  less: () => import('shiki/langs/less.mjs'),
  markdown: () => import('shiki/langs/markdown.mjs'),
  yaml: () => import('shiki/langs/yaml.mjs'),
  toml: () => import('shiki/langs/toml.mjs'),
  ini: () => import('shiki/langs/ini.mjs'),
  xml: () => import('shiki/langs/xml.mjs'),
  python: () => import('shiki/langs/python.mjs'),
  bash: () => import('shiki/langs/bash.mjs'),
  powershell: () => import('shiki/langs/powershell.mjs'),
  go: () => import('shiki/langs/go.mjs'),
  rust: () => import('shiki/langs/rust.mjs'),
  java: () => import('shiki/langs/java.mjs'),
  c: () => import('shiki/langs/c.mjs'),
  cpp: () => import('shiki/langs/cpp.mjs'),
  csharp: () => import('shiki/langs/csharp.mjs'),
  kotlin: () => import('shiki/langs/kotlin.mjs'),
  swift: () => import('shiki/langs/swift.mjs'),
  ruby: () => import('shiki/langs/ruby.mjs'),
  php: () => import('shiki/langs/php.mjs'),
  sql: () => import('shiki/langs/sql.mjs'),
  graphql: () => import('shiki/langs/graphql.mjs'),
  lua: () => import('shiki/langs/lua.mjs'),
  dart: () => import('shiki/langs/dart.mjs'),
  scala: () => import('shiki/langs/scala.mjs'),
  r: () => import('shiki/langs/r.mjs'),
  docker: () => import('shiki/langs/docker.mjs'),
  make: () => import('shiki/langs/make.mjs'),
  diff: () => import('shiki/langs/diff.mjs'),
  nginx: () => import('shiki/langs/nginx.mjs'),
  proto: () => import('shiki/langs/proto.mjs'),
}

const THEME_MODULES: Record<ShikiTheme, () => Promise<unknown>> = {
  'github-dark': () => import('shiki/themes/github-dark.mjs'),
  'github-light': () => import('shiki/themes/github-light.mjs'),
}

const highlighterPromises = new Map<string, Promise<HighlighterLike>>()
const loadedLanguages = new Map<string, Set<string>>()

export function shikiThemeFor(tone: 'light' | 'dark'): ShikiTheme {
  return tone === 'light' ? 'github-light' : 'github-dark'
}

export function normalizeLang(lang: string): string | null {
  const cleaned = lang.trim().toLowerCase()
  if (!cleaned) return null
  return LANG_ALIASES[cleaned] ?? cleaned
}

export function isKnownLanguage(lang: string): boolean {
  const normalized = normalizeLang(lang)
  return Boolean(normalized && LANG_MODULES[normalized])
}

export function getHighlighter(theme: ShikiTheme): Promise<HighlighterLike> {
  let promise = highlighterPromises.get(theme)
  if (!promise) {
    promise = (async () => {
      const [{ createHighlighterCore }, { createOnigurumaEngine }] = await Promise.all([
        import('shiki/core'),
        import('shiki/engine/oniguruma'),
      ])
      const themeModule = await THEME_MODULES[theme]()
      const highlighter = await createHighlighterCore({
        themes: [themeModule as never],
        langs: [],
        engine: createOnigurumaEngine(import('shiki/wasm')),
      })
      return highlighter as unknown as HighlighterLike
    })()
    highlighterPromises.set(theme, promise)
  }
  return promise
}

/**
 * 只装载本份文档实际用到的语言。失败的语言会被记为"已尝试"，
 * 该代码块退化为纯文本，而不是让整份文档编译失败。
 */
export async function prepareLanguages(
  theme: ShikiTheme,
  langs: Iterable<string>,
): Promise<HighlighterLike> {
  const highlighter = await getHighlighter(theme)
  let loaded = loadedLanguages.get(theme)
  if (!loaded) {
    loaded = new Set<string>()
    loadedLanguages.set(theme, loaded)
  }

  for (const raw of langs) {
    const lang = normalizeLang(raw)
    if (!lang || loaded.has(lang)) continue
    const loader = LANG_MODULES[lang]
    if (!loader) {
      loaded.add(lang)
      continue
    }
    try {
      await highlighter.loadLanguage(await loader())
    } catch {
      // 未收录的语言：静默降级为纯文本
    }
    loaded.add(lang)
  }

  return highlighter
}

export function highlightCode(
  highlighter: HighlighterLike,
  code: string,
  lang: string,
  theme: ShikiTheme,
): string | null {
  const normalized = normalizeLang(lang)
  if (!normalized || !LANG_MODULES[normalized]) return null
  try {
    return highlighter.codeToHtml(code, { lang: normalized, theme })
  } catch {
    return null
  }
}
