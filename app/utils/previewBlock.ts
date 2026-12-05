// Блок редактора в том виде, в каком его получает тетрадь ученика (ViewBlock), — для предпросмотра
// прямо в редакторе. На сервере то же самое собирает viewBlock (server/utils/copies.ts).
import { isExercise, parseExercise } from '#shared/exercise'
import type { Block, ExerciseContent, LinkContent, TheoryContent, ViewBlock } from '#shared/types'

export function previewBlock(block: Block, code?: string): ViewBlock {
  const view: ViewBlock = { id: block.id, type: block.type, title: block.title, code, feedback: 'off' }
  if (isExercise(block.type)) {
    const content = block.content as ExerciseContent
    return { ...view, doc: parseExercise(block.type, content).doc, sample: content.sample, instruction: content.instruction }
  }
  if (block.type === 'theory') return { ...view, html: (block.content as TheoryContent).html }
  if (block.type === 'link') {
    const content = block.content as LinkContent
    return { ...view, url: content.url, label: content.label, ...(content.fileId ? { fileUrl: `/files/${content.fileId}`, fileName: content.label || 'Файл' } : {}) }
  }
  return view
}
