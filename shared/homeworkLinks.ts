import type { HomeworkLink } from './types'

export function homeworkUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string' || raw.length > 2048) return
  const value = raw.trim().replace(/^www\./i, 'https://www.')
  if (!/^https?:\/\//i.test(value) || /[\s\\]/u.test(value)) return
  try { return new URL(value).href } catch { return }
}

/** Positions refer to UTF-16 offsets in the plain text sent by the editor. */
export function homeworkLinks(raw: unknown, text: string): HomeworkLink[] | undefined {
  if (raw === undefined) return []
  if (!Array.isArray(raw) || raw.length > text.length) return
  const result: HomeworkLink[] = []
  let end = 0
  for (const link of raw) {
    const href = homeworkUrl(link?.href)
    if (!href || !Number.isInteger(link.from) || !Number.isInteger(link.to) ||
        link.from < end || link.from >= link.to || link.to > text.length) return
    result.push({ from: link.from, to: link.to, href })
    end = link.to
  }
  return result
}
