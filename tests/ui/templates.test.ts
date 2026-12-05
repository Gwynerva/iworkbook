import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { parse, compileTemplate } from '@vue/compiler-sfc'
import { expect, it } from 'vitest'

const root = fileURLToPath(new URL('../../app/', import.meta.url))
function components(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => entry.isDirectory() ? components(join(directory, entry.name)) : entry.name.endsWith('.vue') ? [join(directory, entry.name)] : [])
}
it.each(components(root))('Vue template compiles: %s', (filename) => {
  const { descriptor, errors } = parse(readFileSync(filename, 'utf8'), { filename })
  expect(errors).toEqual([])
  if (descriptor.template) expect(compileTemplate({ id: filename, filename, source: descriptor.template.content }).errors).toEqual([])
})
