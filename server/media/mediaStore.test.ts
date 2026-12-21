// @vitest-environment node
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import * as path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { MEDIA_SRC } from '../../src/kernel/compositions'
import { MediaError, MediaStore } from './mediaStore'
import { inspectWebp, readWebpSize } from './webp'

const example = readFileSync('public/examples/project-1.webp')
const exampleThumb = readFileSync('public/examples/project-1-thumb.webp')

// A RIFF/WEBP header around one chunk, enough for the size reader.
function webp(chunk: string, body: number[]): Uint8Array {
  const bytes = new Uint8Array(40)
  bytes.set([...'RIFF'].map((c) => c.charCodeAt(0)), 0)
  bytes.set([...'WEBP'].map((c) => c.charCodeAt(0)), 8)
  bytes.set([...chunk].map((c) => c.charCodeAt(0)), 12)
  bytes.set(body, 20)
  return bytes
}

// A well-formed RIFF/WEBP file from its chunks, each padded to an even size.
const ascii = (text: string) => [...text].map((c) => c.charCodeAt(0))
const le32 = (n: number) => [n & 255, (n >> 8) & 255, (n >> 16) & 255, (n >>> 24) & 255]
const le24 = (n: number) => [n & 255, (n >> 8) & 255, (n >> 16) & 255]
function riff(chunks: [string, number[]][], trailing: number[] = []): Uint8Array {
  const body = chunks.flatMap(([type, payload]) => [...ascii(type), ...le32(payload.length), ...payload, ...(payload.length % 2 ? [0] : [])])
  return new Uint8Array([...ascii('RIFF'), ...le32(4 + body.length), ...ascii('WEBP'), ...body, ...trailing])
}
// A lossy image chunk of the given size: frame tag, start code, 14-bit dimensions.
const vp8 = (width: number, height: number): [string, number[]] => ['VP8 ', [0, 0, 0, 0x9d, 0x01, 0x2a, width & 255, width >> 8, height & 255, height >> 8]]
// The ICC payload of a committed example, written by Chromium's encoder.
function exampleIcc(): number[] {
  for (let at = 12; at < example.length; ) {
    const size = example.readUInt32LE(at + 4)
    if (example.toString('ascii', at, at + 4) === 'ICCP') return [...example.subarray(at + 8, at + 8 + size)]
    at += 8 + size + (size & 1)
  }
  throw new Error('the example has no ICC profile')
}
const vp8x = (flags: number, width: number, height: number): [string, number[]] => ['VP8X', [flags, 0, 0, 0, ...le24(width - 1), ...le24(height - 1)]]

describe('inspectWebp: only image chunks (spec 025, §3.8)', () => {
  it('accepts the committed examples, a lossless file and an extended one with alpha', () => {
    expect(inspectWebp(example)).toEqual({ ok: true, width: 1600, height: 1000 })
    expect(inspectWebp(exampleThumb)).toMatchObject({ ok: true })
    const bits = 99 | (49 << 14)
    expect(inspectWebp(riff([['VP8L', [0x2f, ...le32(bits)]]]))).toEqual({ ok: true, width: 100, height: 50 })
    expect(inspectWebp(riff([vp8x(0x10, 640, 480), ['ALPH', [1, 2, 3]], vp8(640, 480)]))).toEqual({ ok: true, width: 640, height: 480 })
  })

  it('refuses metadata chunks, an unknown one, and a header that announces metadata', () => {
    for (const type of ['EXIF', 'XMP ', 'ZZZZ', 'ANIM']) {
      expect(inspectWebp(riff([vp8x(0, 640, 480), vp8(640, 480), [type, [1, 2, 3, 4]]])), type).toMatchObject({ ok: false })
    }
    for (const flag of [0x20, 0x08, 0x04, 0x02]) expect(inspectWebp(riff([vp8x(flag, 640, 480), vp8(640, 480)]))).toMatchObject({ ok: false })
  })

  it('passes only the generic sRGB profile Chromium writes: any other profile can carry text', () => {
    const chromium = exampleIcc()
    expect(inspectWebp(riff([vp8x(0x20, 640, 480), ['ICCP', chromium], vp8(640, 480)]))).toMatchObject({ ok: true })
    const edited = [...chromium]
    edited[200] ^= 1
    expect(inspectWebp(riff([vp8x(0x20, 640, 480), ['ICCP', edited], vp8(640, 480)]))).toMatchObject({ ok: false, reason: expect.stringMatching(/perfil de color distinto/) })
    expect(inspectWebp(riff([vp8x(0, 640, 480), ['ICCP', chromium], vp8(640, 480)]))).toMatchObject({ ok: false }) // a profile the header hides
  })

  it('refuses a malformed file: bytes after the RIFF size, a cut chunk, two images, a canvas that lies, misplaced headers', () => {
    expect(inspectWebp(riff([vp8(640, 480)], [1, 2, 3, 4]))).toMatchObject({ ok: false, reason: expect.stringMatching(/tamaño declarado/) })
    expect(inspectWebp(riff([vp8(640, 480)]).subarray(0, 25))).toMatchObject({ ok: false })
    expect(inspectWebp(riff([vp8(640, 480), vp8(640, 480)]))).toMatchObject({ ok: false, reason: expect.stringMatching(/una imagen/) })
    expect(inspectWebp(riff([vp8x(0, 1600, 2000), vp8(64, 64)]))).toMatchObject({ ok: false, reason: expect.stringMatching(/lienzo/) })
    expect(inspectWebp(riff([vp8(640, 480), vp8x(0, 640, 480)]))).toMatchObject({ ok: false })
    expect(inspectWebp(riff([['ALPH', [1]], vp8(640, 480)]))).toMatchObject({ ok: false })
  })
})

describe('readWebpSize', () => {
  it('reads the committed example images (lossy, from the browser encoder)', () => {
    expect(readWebpSize(example)).toEqual({ width: 1600, height: 1000 })
    expect(readWebpSize(exampleThumb)).toEqual({ width: 320, height: 200 })
  })

  it('reads lossless and extended headers', () => {
    // VP8L: signature, then width-1 and height-1 in 14 bits each (100×50).
    const bits = 99 | (49 << 14)
    expect(readWebpSize(webp('VP8L', [0x2f, bits & 255, (bits >> 8) & 255, (bits >> 16) & 255, (bits >>> 24) & 255]))).toEqual({ width: 100, height: 50 })
    // VP8X: flags, reserved, then width-1 and height-1 in 24 bits (640×480).
    expect(readWebpSize(webp('VP8X', [0, 0, 0, 0, 639 & 255, 639 >> 8, 0, 479 & 255, 479 >> 8, 0]))).toEqual({ width: 640, height: 480 })
  })

  it('refuses anything else', () => {
    expect(readWebpSize(new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"></svg> padding padding'))).toBeNull()
    expect(readWebpSize(readFileSync('public/favicon.svg'))).toBeNull()
  })
})

describe('MediaStore', () => {
  let dir = ''
  afterEach(() => rmSync(dir, { recursive: true, force: true }))
  const store = () => new MediaStore((dir = mkdtempSync(path.join(tmpdir(), 'media-'))))

  it('stores an image under its content hash, with a thumbnail beside it, and lists the pair', async () => {
    const media = store()
    const image = await media.storeImage(example)
    expect(image.src).toMatch(MEDIA_SRC)
    expect(image).toMatchObject({ width: 1600, height: 1000 })
    const { thumb } = await media.storeThumb(image.hash, exampleThumb)
    expect(thumb).toBe(`/content/media/${image.hash}-thumb.webp`)
    expect(thumb).toMatch(MEDIA_SRC)
    expect(await media.list()).toEqual([{ src: image.src, thumb, width: 1600, height: 1000, bytes: example.length }])
    // The same bytes are the same file.
    expect((await media.storeImage(example)).src).toBe(image.src)
  })

  it('refuses what is not a WebP, an image over the size, a thumbnail too big or without its image, and paths', async () => {
    const media = store()
    await expect(media.storeImage(readFileSync('public/favicon.svg'))).rejects.toBeInstanceOf(MediaError)
    await expect(media.storeImage(riff([vp8x(0, 1792, 257), vp8(1792, 257)]))).rejects.toThrow(/1792×257/)
    const image = await media.storeImage(example)
    await expect(media.storeThumb(image.hash, example)).rejects.toThrow(/320×400/)
    await expect(media.storeThumb('a'.repeat(64), exampleThumb)).rejects.toThrow(/no corresponde/)
    await expect(media.storeThumb('../../etc', exampleThumb)).rejects.toBeInstanceOf(MediaError)
    await expect(media.read('../site.en.json')).rejects.toBeInstanceOf(MediaError)
  })

  it('both upload paths refuse a file with metadata (spec 025, §3.8)', async () => {
    const media = store()
    const withExif = riff([vp8x(0, 640, 480), vp8(640, 480), ['EXIF', [1, 2, 3, 4]]])
    await expect(media.storeImage(withExif)).rejects.toThrow(/no se guarda.*EXIF/)
    const image = await media.storeImage(example)
    await expect(media.storeThumb(image.hash, riff([vp8x(0, 320, 200), vp8(320, 200), ['XMP ', [1, 2]]]))).rejects.toThrow(/no se guarda/)
  })

  it('does not offer an otherwise valid image with a legacy thumbnail carrying metadata', async () => {
    const media = store()
    const image = await media.storeImage(example)
    writeFileSync(path.join(dir, image.hash + '-thumb.webp'), riff([vp8x(0, 320, 200), vp8(320, 200), ['EXIF', [1, 2]]]))
    expect((await media.list())[0].problem).toMatch(/Miniatura: .*EXIF/)
  })

  it('the library marks a file stored before the check that fails it now', async () => {
    const media = store()
    const old = riff([vp8x(0, 640, 480), vp8(640, 480), ['EXIF', [1, 2, 3, 4]]])
    writeFileSync(path.join(dir, `${'e'.repeat(64)}.webp`), old)
    const [entry] = await media.list()
    expect(entry.problem).toMatch(/EXIF/)
  })
})
