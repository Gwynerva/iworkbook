// «Члены предложения»: ученик подчёркивает слова как подлежащее, сказуемое и т. д.
import type { MembersContent } from '../blocks/types'
import { defineExercise } from './model'
import { normalizeRoles, parseWords, registerTools, wordsTexts } from './words'

export type MemberRole = 'subj' | 'pred' | 'obj' | 'attr' | 'adv'
export const MEMBER_ROLES: MemberRole[] = ['subj', 'pred', 'obj', 'attr', 'adv']
export const MEMBER_LABELS: Record<MemberRole, string> = {
  subj: 'Подлежащее',
  pred: 'Сказуемое',
  obj: 'Дополнение',
  attr: 'Определение',
  adv: 'Обстоятельство',
}
registerTools(Object.fromEntries(MEMBER_ROLES.map((role) => [role, { label: MEMBER_LABELS[role], class: `u-${role}` }])))

export const members = defineExercise<MembersContent>({
  label: 'Члены предложения',
  defaultTitle: 'Подчеркните члены предложения',
  normalize(c, raw) {
    const roles = normalizeRoles(c.text, raw.roles, MEMBER_ROLES)
    return roles ? { ...c, roles } : c
  },
  parse: (content) => parseWords(content.text, content.roles ?? {}, MEMBER_ROLES),
  validAnswer: (value) => (MEMBER_ROLES as unknown[]).includes(value),
  ...wordsTexts,
})
