declare module '*?raw' {
  const content: string
  export default content
}

declare module 'markdown-it-container' {
  import type { MarkdownIt } from 'markdown-it'

  interface ContainerOptions {
    validate?: (params: string) => boolean
    render?: (tokens: any[], index: number) => string
    marker?: string
  }

  const container: (md: MarkdownIt, name: string, options?: ContainerOptions) => void
  export default container
}
