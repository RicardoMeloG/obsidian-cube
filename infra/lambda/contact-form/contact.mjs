// No SDK imports: the local receiver runs this same path without AWS credentials.
import { createHash, createHmac } from 'node:crypto'
import { isIP } from 'node:net'

export const MAX_BYTES = 8192
const digest = (data) => createHash('sha256').update(data).digest('hex')
const replyAddress = /^[a-z0-9!#$%&'*+/=?^_{}|~-]+(?:\.[a-z0-9!#$%&'*+/=?^_{}|~-]+)*@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i

function fields(value) {
  if (!value || typeof value !== 'object' || Object.keys(value).length !== 5 || value.website !== '') return null
  const { name, email, subject, message } = value
  if (![name, email, subject, message].every((s) => typeof s === 'string' && s.trim())) return null
  if (name.length > 80 || subject.length > 120 || message.length > 4000 || email.length > 254) return null
  if ([name, email, subject].some((s) => /[\p{C}\p{Zl}\p{Zp}]/u.test(s))) return null
  if (/\p{Cc}/u.test(message.replace(/[\r\n\t]/g, ''))) return null
  if (!replyAddress.test(email) || email.indexOf('@') > 64) return null
  return { name: name.trim(), email, subject: subject.trim(), message: message.trim() }
}

function result(statusCode, data) {
  return {
    statusCode,
    headers: { 'cache-control': 'no-store', 'content-type': 'application/json', 'x-content-type-options': 'nosniff' },
    body: JSON.stringify(data ?? { accepted: false }),
  }
}

// All three limits are reserved together before calling SES. Keep a failed
// attempt charged too: repeated provider failures must never lift the ceiling.
export function slots(key, ip, email, now) {
  const hour = Math.floor(now / 3600000)
  const expires = Math.floor(now / 1000) + 86400
  const hash = (value) => createHmac('sha256', key).update(String(hour) + ':' + value).digest('hex')
  return [
    { id: 'site:' + hour, limit: 20, expires },
    { id: 'ip:' + hash(ip), limit: 5, expires },
    { id: 'email:' + hash(email.toLowerCase()), limit: 3, expires },
  ]
}

async function readKey(service) {
  const parameter = await service.parameter()
  const key = parameter?.Value
  if (parameter?.Type !== 'SecureString' || typeof key !== 'string' || key.trim().length < 32) throw new Error('Missing key')
  return key
}

export async function receive(event, service) {
  const { method, headers, body } = event
  const { origins, sender, recipient, preview = false } = service
  const ip = headers['x-viewer-ip']
  if (method === 'GET') return result(200, { contact: true, preview, sitekey: service.sitekey })
  if (method !== 'POST') return result(405)
  if (!isIP(ip) || !origins.includes(headers.origin)) return result(403)
  if (!/^application\/json(?:;\s*charset=utf-8)?$/i.test(headers['content-type'] ?? '')) return result(415)
  if (typeof body !== 'string' || !body) return result(400)
  if (Buffer.byteLength(body) > MAX_BYTES) return result(413)
  const hash = digest(body)
  if (headers['x-amz-content-sha256'] !== hash) return result(400)
  let form
  try {
    form = fields(JSON.parse(body))
  } catch {
    return result(400)
  }
  if (!form) return result(400)
  const { name, email, subject, message } = form
  const proof = headers['x-contact-proof']
  if (typeof proof !== 'string' || !proof.length || proof.length > 2048 || /[^A-Za-z0-9._-]/.test(proof)) return result(422)
  try {
    if (!(await service.verify(proof, ip, headers.origin, hash))) return result(422)
    const key = await readKey(service)
    const now = Date.now()
    // Also prevent simultaneous replays during the provider's deduplication window.
    const nonce = { id: 'proof:' + digest(proof), limit: 1, expires: Math.floor(now / 1000) + 600 }
    if (!(await service.reserve([...slots(key, ip, email, now), nonce]))) return result(429)
    await service.send({
      FromEmailAddress: sender,
      Destination: { ToAddresses: [recipient] },
      ReplyToAddresses: [email],
      Content: {
        Simple: {
          Subject: { Charset: 'UTF-8', Data: '[Obsidian Cube] ' + subject },
          Headers: [{ Name: 'X-Obsidian-Contact', Value: 'form' }],
          Body: { Text: { Charset: 'UTF-8', Data: name + ' <' + email + '>\n\n' + message } },
        },
      },
    })
    return result(202, { accepted: true, preview })
  } catch {
    // Never echo or log provider errors, request data or addresses.
    return result(503)
  }
}
