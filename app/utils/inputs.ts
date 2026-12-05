// Поля, в которые ученик печатает ответ: клавиатуре телефона и браузеру незачем подсказывать и исправлять слова.
// Полностью запретить подсказки нельзя — часть клавиатур (например, Samsung) эти атрибуты не учитывает.
export const NO_SUGGEST = { autocomplete: 'off', autocorrect: 'off', autocapitalize: 'off', spellcheck: false, 'data-gramm': 'false' } as const
