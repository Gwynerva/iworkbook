import { checkSchema } from '../db/schema'

export default defineEventHandler(() => {
  checkSchema(useDb())
  return { ok: true }
})
