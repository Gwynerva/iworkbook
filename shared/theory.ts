import { decodeEntities } from './text'

/** Видимый текст теории без разметки: от него отсчитываются пометки маркером, как бы они ни были показаны */
export function theoryText(html: string): string {
  return decodeEntities(html.replace(/<[^>]*>/g, ''))
}
