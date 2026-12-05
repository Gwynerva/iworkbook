/**
 * Коротко обвести кольцом место, к которому только что перешли: оглавление, поиск, переход из ДЗ в тетрадь
 * и обратно, к месту учителя, перенос блока. После мгновенной прокрутки глазу нужна подсказка, что именно открылось.
 */
export function flashElement(el: HTMLElement | null | undefined) {
  if (!el) return
  el.classList.remove('toc-hit')
  void el.offsetWidth // перезапуск анимации, если перешли к тому же месту ещё раз
  el.classList.add('toc-hit')
  el.addEventListener('animationend', () => el.classList.remove('toc-hit'), { once: true })
}

/** Блок по id: берётся первый видимый его элемент — в тетради или в ДЗ */
export function flashBlock(root: HTMLElement | undefined, id: string) {
  if (!root) return
  const escaped = CSS.escape(id)
  flashElement([...root.querySelectorAll<HTMLElement>(`#block-${escaped}, [data-view-block="${escaped}"]`)].find((e) => e.getClientRects().length))
}

/** Строка задания ДЗ */
export function flashHomework(root: HTMLElement | undefined, hwId: string) {
  flashElement(root?.querySelector<HTMLElement>(`[data-hw-id="${CSS.escape(hwId)}"]`))
}
