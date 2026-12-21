// Vite on loopback only. Keep previews independent of credentials or a live
// inbox. Validate and reserve in memory, then discard the mail immediately.
import { readFileSync } from 'node:fs'
import { contactHeaders } from '../infra/edge/security-headers.cjs'
import { randomBytes } from 'node:crypto'
import { MAX_BYTES, receive } from '../infra/lambda/contact-form/contact.mjs'

const addresses = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1'])
const localHost = /^(?:127\.0\.0\.1|localhost|\[::1\])(?::\d+)?$/

export function mountContactPreview(server) {
  const policy = JSON.parse(readFileSync(new URL('../infra/security-headers.json', import.meta.url)))
  const widget = readFileSync(new URL('../public/contact-check.html', import.meta.url))
  server.middlewares.use('/contact-check.html', (request, response) => {
    if (!addresses.has(request.socket.remoteAddress) || !localHost.test(request.headers.host) || request.url !== '/') {
      response.writeHead(403).end()
      return
    }
    response.writeHead(200, { ...contactHeaders(policy), 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache' }).end(widget)
  })
  const secret = randomBytes(32).toString('hex')
  const counts = new Map()
  function reserve(slots) {
    const now = Date.now() / 1000
    for (const [id, item] of counts) if (item.expires < now) counts.delete(id)
    if (slots.some(({ id, limit }) => counts.get(id)?.used >= limit)) return false
    for (const { id, expires } of slots) counts.set(id, { expires, used: (counts.get(id)?.used ?? 0) + 1 })
    return true
  }
  server.middlewares.use('/api/contact', async (request, response) => {
    const { method, headers, socket } = request
    if (!addresses.has(socket.remoteAddress) || !localHost.test(headers.host) || request.url !== '/') {
      response.writeHead(403).end()
      return
    }
    try {
      const chunks = []
      let bytes = 0
      for await (const chunk of request) {
        bytes += chunk.length
        if (bytes > MAX_BYTES) {
          response.writeHead(413).end()
          return
        }
        chunks.push(chunk)
      }
      const result = await receive({
        method,
        headers: { ...headers, 'x-viewer-ip': socket.remoteAddress },
        body: Buffer.concat(chunks).toString('utf8'),
      }, {
        preview: true,
        // Official public test sitekey. This adapter never runs in Lambda.
        sitekey: '1x00000000000000000000AA',
        verify: (token) => token === 'XXXX.DUMMY.TOKEN.XXXX',
        origins: [(socket.encrypted ? 'https://' : 'http://') + headers.host],
        sender: 'contact@example.com',
        recipient: 'owner@example.com',
        parameter: () => ({ Type: 'SecureString', Value: secret }),
        // Every successful test challenge emits the same dummy value. Keep
        // the real hourly limits, omitting only that constant replay key.
        reserve: slots => reserve(slots.filter(({ id }) => !id.startsWith('proof:'))),
        send: () => {},
      })
      response.writeHead(result.statusCode, result.headers).end(result.body)
    } catch {
      response.writeHead(503).end()
    }
  })
}
