import { describe, expect, it, vi } from 'vitest'
import sharp from 'sharp'

vi.stubGlobal('createError', (v: any) => Object.assign(new Error(v.statusMessage), v))
const { processImage, ICON_SIDE } = await import('../../server/utils/images')

const png = (width: number, height: number) =>
  sharp({ create: { width, height, channels: 4, background: { r: 200, g: 40, b: 40, alpha: 1 } } }).png().toBuffer()

describe('processImage', () => {
  it('перекодирует картинку в AVIF и меняет расширение', async () => {
    const out = await processImage(await png(64, 32), 'image/png', 'photo.png')
    expect(out.mime).toBe('image/avif')
    expect(out.name).toBe('photo.avif')
    const meta = await sharp(out.data).metadata()
    expect(meta.format).toBe('heif')
    expect([meta.width, meta.height]).toEqual([64, 32])
  })

  it('уменьшает по большей стороне и не увеличивает маленькие', async () => {
    const out = await processImage(await png(1000, 500), 'image/png', 'big.png', ICON_SIDE)
    const meta = await sharp(out.data).metadata()
    expect([meta.width, meta.height]).toEqual([256, 128])
  })

  it('GIF, SVG и документы сохраняет как есть', async () => {
    const data = Buffer.from('GIF89a')
    expect((await processImage(data, 'image/gif', 'a.gif')).data).toBe(data)
    expect((await processImage(data, 'application/pdf', 'a.pdf')).mime).toBe('application/pdf')
    expect((await processImage(data, 'image/svg+xml', 'a.svg')).mime).toBe('image/svg+xml')
  })

  it('битую картинку отклоняет', async () => {
    await expect(processImage(Buffer.from('not an image'), 'image/jpeg', 'x.jpg')).rejects.toMatchObject({ statusCode: 400 })
  })
})
