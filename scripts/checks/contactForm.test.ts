// @vitest-environment node
import { createHash } from 'node:crypto'
import { describe, expect, it, vi } from 'vitest'
import { receive, slots } from '../../infra/lambda/contact-form/contact.mjs'

const origin = 'https://example.com'
const ip = '203.0.113.8'
const key = 'k'.repeat(32)
const form = {
  name: 'Ana Pérez', email: 'ana+dev@example.com', subject: '¿Conversamos?',
  message: 'Consulta\ncon dos líneas', website: '',
}

function setup() {
  return {
    sender: 'form@example.com',
    recipient: 'owner@example.com',
    origins: [origin],
    sitekey: 'public-widget-key',
    verify: vi.fn(async () => true),
    parameter: vi.fn(() => ({ Type: 'SecureString', Value: key })),
    reserve: vi.fn(() => true),
    send: vi.fn(),
  }
}

function request(overrides: Record<string, unknown> = {}) {
  const body = JSON.stringify({ ...form, ...overrides })
  const hash = createHash('sha256').update(body).digest('hex')
  const headers: Record<string, string> = {
    'x-viewer-ip': ip, origin, 'content-type': 'application/json', 'x-contact-proof': 'widget-token',
    'x-amz-content-sha256': hash,
  }
  return { method: 'POST', headers, body }
}

describe('contact receiver (spec 027)', () => {
  it('responds to a same-site availability check without touching the provider or exposing configuration', async () => {
    const service = setup()
    const response = await receive({ method: 'GET', headers: {} }, service)
    expect(JSON.parse(response.body)).toEqual({ contact: true, preview: false, sitekey: service.sitekey })
    expect(response.headers['cache-control']).toBe('no-store')
    expect(service.parameter).not.toHaveBeenCalled()
    expect(service.send).not.toHaveBeenCalled()
  })

  it('sends one plain-text message to the owner only and sets the visitor as Reply-To', async () => {
    const service = setup()
    const response = await receive(request(), service)
    expect(response.statusCode).toBe(202)
    expect(JSON.parse(response.body)).toEqual({ accepted: true, preview: false })
    expect(service.send).toHaveBeenCalledTimes(1)
    expect(service.send).toHaveBeenCalledWith({
      FromEmailAddress: service.sender,
      Destination: { ToAddresses: [service.recipient] },
      ReplyToAddresses: [form.email],
      Content: { Simple: {
        Subject: { Charset: 'UTF-8', Data: '[Obsidian Cube] ' + form.subject },
        Headers: [{ Name: 'X-Obsidian-Contact', Value: 'form' }],
        Body: { Text: { Charset: 'UTF-8', Data: form.name + ' <' + form.email + '>\n\n' + form.message } },
      } },
    })
  })

  it('accepts all character limits together when the byte limit allows it', async () => {
    const data = { name: 'a'.repeat(80), subject: 'b'.repeat(120), message: 'c'.repeat(4000) }
    expect((await receive(request(data), setup())).statusCode).toBe(202)
  })

  it.each([
    { website: 'spam' }, { website: undefined }, { name: '' }, { name: ' '.repeat(10) }, { subject: '\t' },
    { name: 'a'.repeat(81) }, { subject: 'b'.repeat(121) }, { message: 'c'.repeat(4001) }, { message: {} },
    { name: 'x\r\nBcc: x@example.com' }, { email: 'x@example.com\n' }, { subject: 'x\rCc: test' },
    { email: 'a@example.com,b@example.com' }, { email: 'a..b@example.com' }, { email: 'a@-foo.example' },
    { email: 'me@localhost' }, { email: 'a'.repeat(65) + '@example.com' }, { to: 'someone@example.com' },
  ])('rejects traps, forged destinations, injection and malformed fields (case %#)', async (data) => {
    const service = setup()
    expect((await receive(request(data), service)).statusCode).toBe(400)
    expect(service.reserve).not.toHaveBeenCalled()
    expect(service.send).not.toHaveBeenCalled()
  })

  it('checks the exact body, origin and trusted viewer IP with the verifier', async () => {
    const service = setup()
    const event = request()
    await receive(event, service)
    expect(service.verify).toHaveBeenCalledWith('widget-token', ip, origin, event.headers['x-amz-content-sha256'])
  })

  it('bounds bytes independently of character counts', async () => {
    const size = 8192 - Buffer.byteLength(request({ message: '' }).body)
    const message = '語'.repeat(Math.floor(size / 3)) + 'x'.repeat(size % 3)
    expect((await receive(request({ message }), setup())).statusCode).toBe(202)
    expect((await receive(request({ message: message + 'x' }), setup())).statusCode).toBe(413)
    expect((await receive(request({ message: '語'.repeat(3000) }), setup())).statusCode).toBe(413)
  })

  it('rejects absent or malformed CAPTCHA proofs before calling any backend service', async () => {
    const service = setup()
    for (const token of [undefined, '', ' ', 'a'.repeat(2049), 'two,tokens']) {
      const event = request()
      if (token === undefined) delete event.headers['x-contact-proof']
      else event.headers['x-contact-proof'] = token
      expect((await receive(event, service)).statusCode).toBe(422)
    }
    expect(service.verify).not.toHaveBeenCalled()
    expect(service.parameter).not.toHaveBeenCalled()
    expect(service.reserve).not.toHaveBeenCalled()
    expect(service.send).not.toHaveBeenCalled()
  })

  it('keeps quotas and mail untouched on rejected proofs and verification outages', async () => {
    const service = setup()
    const event = request()
    service.verify.mockResolvedValueOnce(false)
    expect((await receive(event, service)).statusCode).toBe(422)
    service.verify.mockRejectedValueOnce(new Error('private'))
    expect((await receive(request(), service)).statusCode).toBe(503)
    expect(service.reserve).not.toHaveBeenCalled()
    expect(service.send).not.toHaveBeenCalled()
  })

  it('refuses methods, foreign origins, a missing edge IP, MIME confusion and tampered bytes', async () => {
    const service = setup()
    const event = request()
    expect((await receive({ ...event, method: 'PUT' }, service)).statusCode).toBe(405)
    expect((await receive({ ...event, body: event.body + ' ' }, service)).statusCode).toBe(400)
    const send = async (headers: Record<string, string>) =>
      (await receive({ ...event, headers: { ...event.headers, ...headers } }, service)).statusCode
    expect(await send({ origin: origin + '.evil' })).toBe(403)
    expect(await send({ 'x-viewer-ip': '', 'x-forwarded-for': ip })).toBe(403)
    expect(await send({ 'content-type': 'text/plain' })).toBe(415)
    expect(service.parameter).not.toHaveBeenCalled()
  })

  it('uses hourly keyed digests, separate limits and expiring counters', () => {
    const entries = slots(key, ip, form.email, 1000)
    expect(entries.map(({ limit }) => limit)).toEqual([20, 5, 3])
    expect(entries.every(({ expires }) => expires === 86401)).toBe(true)
    expect(JSON.stringify(entries)).not.toContain(ip)
    expect(JSON.stringify(entries)).not.toContain(form.email)
    expect(slots(key, ip, form.email.toUpperCase(), 1000)).toEqual(entries)
    expect(slots(key, ip, form.email, 3600000)[1].id).not.toBe(entries[1].id)
    expect(slots('z'.repeat(32), ip, form.email, 1000)[2].id).not.toBe(entries[2].id)
  })

  it('fails closed on quota, secret and provider errors, without retries or details', async () => {
    const service = setup()
    service.reserve.mockReturnValueOnce(false)
    expect((await receive(request(), service)).statusCode).toBe(429)
    service.parameter.mockReturnValueOnce({ Type: 'String', Value: key })
    expect((await receive(request(), service)).statusCode).toBe(503)
    service.parameter.mockReturnValueOnce({ Type: 'SecureString', Value: '' })
    expect((await receive(request(), service)).statusCode).toBe(503)
    service.reserve.mockImplementationOnce(() => { throw new Error('private') })
    expect((await receive(request(), service)).statusCode).toBe(503)
    expect(service.send).not.toHaveBeenCalled()
    service.send.mockRejectedValueOnce(new Error('private'))
    const response = await receive(request(), service)
    expect(response.statusCode).toBe(503)
    expect(response.body).not.toContain('private')
    expect(service.send).toHaveBeenCalledTimes(1)
  })
})
