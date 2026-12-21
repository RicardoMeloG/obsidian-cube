import assert from 'node:assert/strict'
import { createHash, randomUUID } from 'node:crypto'
import { test } from 'node:test'
import { contactHandler } from '../lambda/contact-form/aws.mjs'

const env = {
  CONTACT_SENDER: 'sender@example.org',
  CONTACT_RECIPIENT: 'owner@example.org',
  COUNTERS_TABLE: 'test-counters',
  TURNSTILE_SITEKEY: 'public-widget-key',
  TURNSTILE_PARAMETER: '/test/widget',
  HASH_PARAMETER: '/test/hash-key',
  ORIGINS: '["https://example.org"]',
}

function submission(email = 'visitor@example.com', ip = '203.0.113.7') {
  const json = JSON.stringify({ name: 'Ana', subject: 'Consulta', email, message: '¿Conversamos?', website: '' })
  return {
    requestContext: { http: { method: 'POST' } },
    headers: {
      'x-viewer-ip': ip,
      'x-contact-proof': randomUUID(),
      'x-amz-content-sha256': createHash('sha256').update(json).digest('hex'),
      'content-type': 'application/json',
      origin: 'https://example.org',
    },
    body: Buffer.from(json).toString('base64'),
    isBase64Encoded: true,
  }
}

function receiver() {
  let submittedHash
  const counts = new Map()
  const sent = []
  const aws = {
    async fetch(url, options) {
      assert.equal(url, 'https://challenges.cloudflare.com/turnstile/v0/siteverify')
      assert.equal(options.method, 'POST')
      assert.equal(options.redirect, 'error')
      assert.deepEqual([...options.body.keys()].sort(), ['remoteip', 'response', 'secret'])
      assert.equal(options.body.get('secret'), '0x' + 's'.repeat(30))
      return Response.json({ success: true, hostname: 'example.org', action: 'contact', cdata: submittedHash })
    },
    async getParameter(input) {
      if (input.Name === env.TURNSTILE_PARAMETER && input.WithDecryption) {
        return { Parameter: { Type: 'SecureString', Value: '0x' + 's'.repeat(30) } }
      }
      assert.deepEqual(input, { Name: env.HASH_PARAMETER, WithDecryption: true })
      return { Parameter: { Type: 'SecureString', Value: 'k'.repeat(64) } }
    },
    async transact({ TransactItems }) {
      assert.equal(TransactItems.length, 4)
      assert.match(TransactItems[3].Update.Key.id.S, /^proof:[a-f0-9]{64}$/)
      assert.equal(TransactItems[3].Update.ExpressionAttributeValues[':limit'].N, '1')
      const updates = TransactItems.map(({ Update: update }) => {
        assert.equal(update.TableName, env.COUNTERS_TABLE)
        assert.equal(update.ConditionExpression, 'attribute_not_exists(#n) OR #n < :limit')
        assert.equal(update.UpdateExpression, 'SET #ttl = :expires ADD #n :one')
        assert.equal(update.ExpressionAttributeValues[':one'].N, '1')
        assert.equal(update.ExpressionAttributeNames['#ttl'], 'expires')
        assert.ok(Number(update.ExpressionAttributeValues[':expires'].N) > Date.now() / 1000)
        return { id: update.Key.id.S, limit: Number(update.ExpressionAttributeValues[':limit'].N) }
      })
      if (updates.some(({ id, limit }) => counts.get(id) >= limit)) {
        throw Object.assign(new Error('rate'), { CancellationReasons: [{ Code: 'ConditionalCheckFailed' }] })
      }
      for (const { id } of updates) counts.set(id, (counts.get(id) ?? 0) + 1)
    },
    async sendEmail(input) { sent.push(input) },
  }
  const handler = contactHandler(env, aws)
  submittedHash = submission().headers['x-amz-content-sha256']
  return { aws, sent, handle(event) {
    submittedHash = event.headers['x-amz-content-sha256']
    return handler(event)
  } }
}

test('decodes a function URL payload and bounds all three counters in a single transaction', async (context) => {
  context.mock.method(Date, 'now', () => 1800000000000)
  const { handle, sent } = receiver()
  const post = async (...args) => (await handle(submission(...args))).statusCode
  for (let i = 0; i < 3; i++) assert.equal(await post(), 202)
  assert.equal(await post('VISITOR@example.com'), 429)
  for (let i = 0; i < 2; i++) assert.equal(await post('second@example.com'), 202)
  assert.equal(await post('third@example.com'), 429)
  for (let i = 1; i <= 15; i++) assert.equal(await post('p' + i + '@example.com', '192.0.2.' + i), 202)
  assert.equal(await post('last@example.com', '192.0.2.99'), 429)
  assert.equal(sent.length, 20)
  assert.deepEqual(sent[0].Destination, { ToAddresses: [env.CONTACT_RECIPIENT] })
  assert.deepEqual(sent[0].ReplyToAddresses, ['visitor@example.com'])
  assert.equal(sent[0].FromEmailAddress, env.CONTACT_SENDER)
})

test('one proof authorizes one send across concurrent requests and an hour boundary', async context => {
  const now = context.mock.method(Date, 'now', () => Date.UTC(2026, 11, 17, 1, 59, 59))
  const { handle, sent } = receiver()
  const event = submission()
  const replies = await Promise.all([handle(event), handle(event)])
  assert.deepEqual(replies.map(r => r.statusCode).sort(), [202, 429])
  now.mock.mockImplementation(() => Date.UTC(2026, 11, 17, 2, 0, 5))
  assert.equal((await handle(event)).statusCode, 429)
  assert.equal(sent.length, 1)
})

test('a provider failure still consumes the proof', async () => {
  const { aws } = receiver()
  const failed = contactHandler(env, { ...aws, sendEmail: async () => { throw new Error('unavailable') } })
  const event = submission()
  assert.equal((await failed(event)).statusCode, 503)
  assert.equal((await failed(event)).statusCode, 429)
})

test('a transaction conflict or unavailable mailbox never returns an acceptance receipt', async () => {
  const { handle, aws, sent } = receiver()
  aws.transact = async () => { throw new Error('unavailable') }
  assert.equal((await handle(submission())).statusCode, 503)
  assert.equal(sent.length, 0)
  const failed = contactHandler(env, { ...receiver().aws, sendEmail: async () => { throw new Error('unavailable') } })
  assert.equal((await failed(submission())).statusCode, 503)
})

test('rejects bad Siteverify results before reserving or sending', async () => {
  const { handle, aws, sent } = receiver()
  let reserved = false
  aws.transact = async () => { reserved = true }
  const event = submission()
  const success = { success: true, hostname: 'example.org', action: 'contact', cdata: event.headers['x-amz-content-sha256'] }
  for (const fields of [
    { success: false, 'error-codes': ['timeout-or-duplicate'] }, { success: 'true' },
    { action: 'login' }, { hostname: 'evil.example.org' }, { cdata: 'other-body' },
  ]) {
    aws.fetch = async () => Response.json({ ...success, ...fields })
    assert.equal((await handle(event)).statusCode, 422)
  }
  for (const fail of [() => new Response('bad'), () => new Response('', { status: 503 }),
    () => { throw new Error('timeout') }]) {
    aws.fetch = fail
    assert.equal((await handle(event)).statusCode, 503)
  }
  aws.getParameter = async () => ({ Parameter: { Type: 'SecureString', Value: '1x' + '0'.repeat(31) + 'AA' } })
  aws.fetch = async () => Response.json(success)
  assert.equal((await handle(event)).statusCode, 503)
  assert.equal(reserved, false)
  assert.equal(sent.length, 0)
})
