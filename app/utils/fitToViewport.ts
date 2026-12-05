/** Всплывающее меню или попап у поля на краю экрана сдвигаем, чтобы оно не уходило ни за правую, ни за левую границу (телефоны) */
export function fitToViewport(el: unknown) {
  if (!(el instanceof HTMLElement)) return
  el.style.left = ''
  el.style.right = ''
  el.style.translate = ''
  if (el.getBoundingClientRect().right <= window.innerWidth - 8) return
  el.style.left = 'auto'
  el.style.right = '0'
  const left = el.getBoundingClientRect().left
  if (left < 8) el.style.translate = `${8 - left}px 0`
}
