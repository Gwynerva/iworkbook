import { BLOCK_LABELS, type BlockType } from '#shared/types'

const groups: { title: string; types: BlockType[] }[] = [
  { title: 'Структура и материалы', types: ['section','theory','link'] },
  { title: 'Слова и пунктуация', types: ['gaps','brackets','punctuation','stress','marks','members'] },
  { title: 'Сопоставление и таблицы', types: ['matching','table','fillTable'] },
  { title: 'Письменные ответы', types: ['essay','editing'] },
  { title: 'Запоминание и диктант', types: ['cards','dictation'] },
]
const synonyms: Partial<Record<BlockType,string>> = {
  members:'подчёркивание разбор предложения', essay:'сочинение свободный текст', marks:'выделение слов цвет',
  table:'таблица распределение по столбцам', stress:'орфоэпия', gaps:'буквы пропуски', fillTable:'ячейки заполнение таблицы', link:'файл вложение',
}
const normalize = (s: string) => s.toLowerCase().replaceAll('ё','е').trim()
export function blockPickerGroups(query: string) {
  const words = normalize(query).split(/\s+/)
  return groups.map(group => ({ ...group, types: group.types.filter(type => {
    const text = normalize([group.title, BLOCK_LABELS[type], synonyms[type]].join(' '))
    return words.every(word => text.includes(word))
  }) })).filter(group => group.types.length)
}
