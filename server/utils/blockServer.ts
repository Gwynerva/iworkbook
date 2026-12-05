// Серверная часть типов блоков: то, чему не место в общем коде (очистка HTML, файлы на диске).
// Типу, у которого здесь нет записи, ничего особенного на сервере не нужно: упражнения целиком
// описываются разобранной разметкой (Parsed) и проходят как есть.
import { fileRecord } from './files'
import { safeLinkUrl, safeTheoryHtml, safeWritingHtml } from './safeHtml'
import { annotationLength } from '#shared/annotations'
import type { Parsed } from '#shared/exercise'
import { theoryText } from '#shared/theory'
import type { Block, BlockType, ViewBlock } from '#shared/types'
import type { ContentMap } from '#shared/blocks/types'

interface ServerBlock<T extends BlockType> {
  /** Содержимое, пришедшее извне, становится безопасным */
  secure(content: ContentMap[T]): ContentMap[T]
  /** Поля блока в том виде, в каком он уходит в браузер. Содержимое уже безопасно: secure применяется при записи */
  view(content: ContentMap[T]): Partial<ViewBlock>
  /** Длина текста, по которому можно ставить пометки маркером */
  markable?(content: ContentMap[T]): number
}

const SERVER: { [T in BlockType]?: ServerBlock<T> } = {
  editing: { secure: c => ({ ...c, text: safeWritingHtml(c.text) }), view: () => ({}) },
  theory: {
    secure: (c) => ({ html: safeTheoryHtml(c.html) }),
    view: (c) => ({ html: c.html }),
    markable: (c) => theoryText(c.html).length,
  },
  link: {
    secure: (c) => ({ ...c, url: safeLinkUrl(c.url) }),
    view(c) {
      const file = fileRecord(c.fileId)
      return { url: safeLinkUrl(c.url), label: c.label, ...(file ? { fileUrl: `/files/${file.id}`, fileName: file.name, fileMime: file.mime } : {}) }
    },
  },
}

const serverBlock = <T extends BlockType>(type: T) => SERVER[type] as ServerBlock<T> | undefined

/** Блок, пришедший извне, с безопасным содержимым */
export function secureBlock<B extends Block>(block: B): B {
  const server = serverBlock(block.type)
  return server ? { ...block, content: server.secure(block.content) } : block
}

/** Поля содержимого блока для браузера */
export function viewContent(block: Block): Partial<ViewBlock> {
  return serverBlock(block.type)?.view(block.content) ?? {}
}

/** Длина текста блока для пометок маркером; 0 — пометки в блоке не ставятся */
export function markableLength(block: Block, parsed: Parsed | undefined): number {
  return serverBlock(block.type)?.markable?.(block.content) ?? (parsed ? annotationLength(parsed.doc) : 0)
}
