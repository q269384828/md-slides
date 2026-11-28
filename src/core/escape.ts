const HTML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
}

export function escapeHtml(value: string): string {
  return value.replaceAll(/[&<>"']/g, (char) => HTML_ESCAPES[char] ?? char)
}

export function escapeAttr(value: string): string {
  return escapeHtml(value)
}

/** 用于 `style="background-image:url(...)"` 场景，过滤掉可能破坏语法的字符 */
export function escapeCssUrl(value: string): string {
  return value.replaceAll(/["'()\\\s]/g, (char) => encodeURIComponent(char))
}
