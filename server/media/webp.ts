import { createHash } from 'node:crypto'

// Reads the size of a WebP image from its header, without decoding it, so the
// admin can refuse anything that is not a WebP of the expected size before it
// is stored (spec 011, AD-03). The browser resizes and encodes; the server only
// checks. Covers the three WebP flavours: lossy (VP8), lossless (VP8L) and
// extended (VP8X, with alpha or metadata).
export type WebpSize = { width: number; height: number }

const ascii = (bytes: Uint8Array, from: number, length: number) => String.fromCharCode(...bytes.subarray(from, from + length))
const uint24 = (bytes: Uint8Array, at: number) => bytes[at] | (bytes[at + 1] << 8) | (bytes[at + 2] << 16)
const uint16 = (bytes: Uint8Array, at: number) => bytes[at] | (bytes[at + 1] << 8)

export function readWebpSize(bytes: Uint8Array): WebpSize | null {
  if (bytes.length < 30 || ascii(bytes, 0, 4) !== 'RIFF' || ascii(bytes, 8, 4) !== 'WEBP') return null
  const chunk = ascii(bytes, 12, 4)
  if (chunk === 'VP8X') {
    return { width: 1 + uint24(bytes, 24), height: 1 + uint24(bytes, 27) }
  }
  if (chunk === 'VP8 ') {
    // Key frame start code, then two 14-bit dimensions.
    if (bytes[23] !== 0x9d || bytes[24] !== 0x01 || bytes[25] !== 0x2a) return null
    return { width: uint16(bytes, 26) & 0x3fff, height: uint16(bytes, 28) & 0x3fff }
  }
  if (chunk === 'VP8L') {
    if (bytes[20] !== 0x2f) return null
    const bits = bytes[21] | (bytes[22] << 8) | (bytes[23] << 16) | (bytes[24] << 24)
    return { width: 1 + (bits & 0x3fff), height: 1 + ((bits >>> 14) & 0x3fff) }
  }
  return null
}

// The whole file, chunk by chunk (spec 025, §3.8): a stored image carries no
// metadata, whoever sent it. Only the image chunks are allowed (an allow-list,
// so a chunk type nobody thought of is refused too): exactly one VP8 or VP8L,
// an optional VP8X first, and ALPH with it. One colour profile passes: the
// generic sRGB profile Chromium's encoder writes into every canvas WebP (456
// bytes, no personal data), identified by its hash; any other ICCP is refused,
// since a profile can carry free text. A VP8X that announces EXIF, XMP,
// animation, or a profile the file does not carry, is refused, and its canvas
// must match the image, so the size limits cannot be met by the header alone. The chunks must
// end exactly at the RIFF size: no truncated list, no bytes after it.
// `reason` is named on both sides so callers read it without narrowing (the
// server's tsconfig narrows less than the site's).
export type WebpCheck = ({ ok: true; reason?: undefined } & WebpSize) | { ok: false; reason: string }

const IMAGE_CHUNKS = new Set(['VP8 ', 'VP8L'])
const ALLOWED_CHUNKS = new Set(['VP8 ', 'VP8L', 'VP8X', 'ALPH', 'ICCP'])
// The sRGB profile of Chromium's canvas encoder (Skia), as the committed
// examples carry it; SHA-256 of the ICCP chunk's payload.
export const KNOWN_ICC_PROFILES = new Set(['12afb4d9953adee0607d347daee5b78b18d6b3cab2d572b88970703f5edb37bc'])
// VP8X flags: EXIF, XMP, animation (alpha, 0x10, is allowed; ICC, 0x20, is checked against the chunk).
const ICC_FLAG = 0x20
const METADATA_FLAGS = 0x08 | 0x04 | 0x02
const uint32 = (bytes: Uint8Array, at: number) => (bytes[at] | (bytes[at + 1] << 8) | (bytes[at + 2] << 16) | (bytes[at + 3] << 24)) >>> 0

function imageSize(bytes: Uint8Array, type: string, at: number, size: number): WebpSize | null {
  if (type === 'VP8 ') {
    if (size < 10 || bytes[at + 3] !== 0x9d || bytes[at + 4] !== 0x01 || bytes[at + 5] !== 0x2a) return null
    return { width: uint16(bytes, at + 6) & 0x3fff, height: uint16(bytes, at + 8) & 0x3fff }
  }
  if (size < 5 || bytes[at] !== 0x2f) return null
  const bits = uint32(bytes, at + 1)
  return { width: 1 + (bits & 0x3fff), height: 1 + ((bits >>> 14) & 0x3fff) }
}

export function inspectWebp(bytes: Uint8Array): WebpCheck {
  const fail = (reason: string): WebpCheck => ({ ok: false, reason })
  if (bytes.length < 20 || ascii(bytes, 0, 4) !== 'RIFF' || ascii(bytes, 8, 4) !== 'WEBP') return fail('no es una imagen WebP')
  if (uint32(bytes, 4) + 8 !== bytes.length) return fail('su tamaño declarado no coincide con el archivo')
  const chunks: { type: string; at: number; size: number }[] = []
  for (let at = 12; at < bytes.length; ) {
    if (at + 8 > bytes.length) return fail('su lista de trozos está cortada')
    const type = ascii(bytes, at, 4)
    const size = uint32(bytes, at + 4)
    const end = at + 8 + size + (size & 1)
    if (end > bytes.length) return fail('un trozo pasa del final del archivo')
    chunks.push({ type, at: at + 8, size })
    at = end
  }
  const unknown = chunks.find((chunk) => !ALLOWED_CHUNKS.has(chunk.type))
  if (unknown) return fail(`trae un trozo «${unknown.type.trim()}», que no es de imagen (metadatos u otro contenido)`)
  const images = chunks.filter((chunk) => IMAGE_CHUNKS.has(chunk.type))
  if (images.length !== 1) return fail('debe tener exactamente una imagen')
  const extended = chunks.filter((chunk) => chunk.type === 'VP8X')
  if (extended.length > 1 || (extended.length === 1 && chunks[0].type !== 'VP8X')) return fail('su encabezado extendido está mal ubicado')
  if (extended.length === 0 && chunks.some((chunk) => chunk.type === 'ALPH')) return fail('trae transparencia sin encabezado extendido')
  const profiles = chunks.filter((chunk) => chunk.type === 'ICCP')
  if (profiles.length > 1 || (profiles.length === 1 && extended.length === 0)) return fail('trae un perfil de color mal ubicado')
  if (profiles.length === 1 && !KNOWN_ICC_PROFILES.has(createHash('sha256').update(bytes.subarray(profiles[0].at, profiles[0].at + profiles[0].size)).digest('hex'))) {
    return fail('trae un perfil de color distinto del sRGB que escribe Chromium (un perfil puede llevar texto)')
  }
  const image = imageSize(bytes, images[0].type, images[0].at, images[0].size)
  if (!image) return fail('su imagen no se puede leer')
  if (extended.length === 1) {
    const { at, size } = extended[0]
    if (size < 10) return fail('su encabezado extendido está cortado')
    if (bytes[at] & METADATA_FLAGS) return fail('anuncia metadatos o animación')
    if (Boolean(bytes[at] & ICC_FLAG) !== (profiles.length === 1)) return fail('su encabezado no coincide con el perfil de color que trae')
    if (1 + uint24(bytes, at + 4) !== image.width || 1 + uint24(bytes, at + 7) !== image.height) return fail('el tamaño de su lienzo no coincide con el de la imagen')
  }
  return { ok: true, ...image }
}
