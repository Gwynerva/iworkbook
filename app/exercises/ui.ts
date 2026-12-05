// Клиентский модуль вида упражнения: как оно правится и показывается.
// Логика вида (разбор, проверка) — в shared/exercises; здесь только интерфейс.
import type { Component } from 'vue'
import type { Parsed } from '#shared/exercise'

export interface ExerciseUi {
  /** Подсказка учителю: как писать разметку */
  help: string
  /** Компонент показа; интерфейс — ExerciseViewProps (view.ts) */
  view: Component
  /** Свои настройки вида в редакторе: v-model — содержимое блока, prop type и optionsProps */
  options?: Component
  optionsProps?: Record<string, unknown>
  /** Настройки зависят от текста и стоят под ним, а не над ним */
  optionsBelow?: boolean
  textPlaceholder?: string
  /** Упражнение задаётся не текстом, а своими настройками (options): поля текста в редакторе нет */
  noText?: boolean
  /**
   * Предпросмотр в редакторе: key — с правильными ответами из разметки;
   * pick — учитель задаёт ответы щелчком по словам (content.roles); none — предпросмотра нет
   */
  preview: 'key' | 'pick' | 'none'
  /** Короткая сводка над предпросмотром: «Заданий: 5» */
  summary(parsed: Parsed): string
}

export function defineExerciseUi(ui: ExerciseUi) {
  return ui
}

/** Сколько правильных ответов задано в разметке */
export const keyCount = (parsed: Parsed) => Object.keys(parsed.key).length
