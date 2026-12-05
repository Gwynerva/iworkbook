import { createError } from 'h3'

/**
 * Ошибка API с текстом для человека. Текст кладётся и в message (его читает клиент), и в statusMessage
 * (статусная строка ответа). statusMessage присваивается после создания: h3 предупреждает о не-ASCII в нём.
 */
export function httpError(statusCode: number, text: string) {
  const error = createError({ statusCode, message: text })
  error.statusMessage = text
  return error
}

/** Тело запроса — объект; иначе 400 */
export function bodyObject<T extends object>(body: unknown): Partial<T> {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw httpError(400, 'Неверный запрос')
  return body as Partial<T>
}

/** Строка из запроса без крайних пробелов, не длиннее max; не строка — пустая строка */
export function stringInput(value: unknown, max: number): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : ''
}

/** Новый пароль учителя: строка от 8 до 1024 символов */
export function passwordInput(value: unknown): string {
  if (typeof value !== 'string' || value.length < 8 || value.length > 1024) throw httpError(400, 'Пароль должен быть от 8 до 1024 символов')
  return value
}
