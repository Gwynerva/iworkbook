import sanitize from 'sanitize-html'

const textColorValues = [/^#[0-9a-f]{6}$/i, /^rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\)$/i]

export function safeWritingHtml(html: string): string {
  return sanitize(html, {
    allowedTags: ['p', 'br', 'strong', 'b', 'em', 'i', 'u', 's', 'a', 'blockquote', 'span', 'ul', 'ol', 'li', 'h2', 'h3'],
    allowedAttributes: { span: ['style'], a: ['href'], p: ['style'], h2: ['style'], h3: ['style'], ol: ['start'] },
    allowedStyles: {
      '*': { 'text-align': [/^(left|right|center|justify)$/] },
      span: { color: textColorValues, 'background-color': textColorValues },
    },
    allowedSchemes: ['http', 'https', 'mailto'], allowProtocolRelative: false,
  })
}

const BASE = 'http://site.invalid'

/**
 * Безопасная ссылка: http(s), mailto или путь на этом сайте. Относительная ссылка разбирается так же,
 * как её разберёт браузер: «//host» и «/\host» уводят на чужой сайт и отклоняются.
 */
export function safeLinkUrl(value: unknown): string {
  if (typeof value !== 'string') return ''
  const url = value.trim()
  try {
    if (url.startsWith('/')) return new URL(url, BASE).origin === BASE ? url : ''
    return ['https:', 'http:', 'mailto:'].includes(new URL(url).protocol) ? url : ''
  } catch { return '' }
}

/** Preserve Tiptap formatting, but never scripts, event handlers, frames or executable URLs. */
export function safeTheoryHtml(html: unknown): string {
  return sanitize(String(html ?? ''), {
    allowedTags: [...sanitize.defaults.allowedTags, 'img', 's', 'u'],
    allowedAttributes: {
      '*': ['style'],
      a: ['href', 'title', 'target', 'rel'],
      img: ['src', 'alt', 'title', 'width', 'height', 'data-align'],
      td: ['colspan', 'rowspan', 'colwidth'], th: ['colspan', 'rowspan', 'colwidth'],
    },
    allowedSchemes: ['http', 'https', 'mailto'],
    allowProtocolRelative: false,
    allowedStyles: {
      '*': {
        color: [/^#[\da-f]{3,8}$/i, /^rgba?\([\d., %]+\)$/i, /^[a-z]+$/i],
        'background-color': [/^#[\da-f]{3,8}$/i, /^rgba?\([\d., %]+\)$/i, /^[a-z]+$/i],
        'text-align': [/^(left|right|center|justify)$/],
        width: [/^\d+(\.\d+)?(px|%)$/], height: [/^\d+(\.\d+)?(px|%)$/],
        'max-width': [/^(100%|\d+px)$/],
      },
    },
    transformTags: { a: (tagName, attribs) => ({tagName, attribs: {...attribs,rel:'noopener noreferrer'}}) },
  })
}
