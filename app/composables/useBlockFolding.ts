import type { SectionInfo, StructureBlock } from '#shared/sections'

/**
 * Свёрнутость тетради — общая для редактора и тетради ученика: разделы (useSections) и компактные блоки
 * (useCompact) под одним ключом хранения, переход к найденному блоку и пункты оглавления.
 */
export function useBlockFolding<B extends StructureBlock>(options: {
  blocks: () => B[]
  /** Ключ запоминания в этом браузере: своя тетрадь — свой ключ */
  storageKey: () => string
  root: Ref<HTMLElement | undefined>
  /** Блоки по умолчанию свёрнуты в одну строку */
  compactByDefault: () => boolean
  /** Номер раздела для оглавления */
  code: (id: string) => string | undefined
  /** Пометка справа в оглавлении */
  note: (section: SectionInfo) => string
  /** Раздел в оглавлении приглушён */
  muted?: (id: string) => boolean | undefined
}) {
  const sections = useSections(options.blocks, options.storageKey, options.root)
  const compact = useCompact(options.storageKey, options.compactByDefault)

  /** Раскрыть блок и разделы над ним */
  async function revealBlock(id: string, includeSelf?: boolean) {
    compact.open(id)
    await sections.reveal(id, includeSelf)
  }
  /** Перейти к блоку (оглавление, поиск): раскрыть, прокрутить и обвести */
  async function openBlock(id: string) {
    compact.open(id)
    await sections.go(id)
    flashBlock(options.root.value, id)
  }
  const navItems = computed(() => sections.sections.value.map((s) => ({
    id: s.id, code: options.code(s.id), title: s.title || 'Раздел', level: s.level, note: options.note(s), muted: options.muted?.(s.id),
  })))

  return { ...sections, compact, revealBlock, openBlock, navItems }
}
