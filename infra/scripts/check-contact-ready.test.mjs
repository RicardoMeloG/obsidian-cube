import { readFileSync } from 'node:fs'
import { CLEAN_PATHS_CODE } from '../edge/clean-paths.cjs'
import assert from 'node:assert/strict'
import test from 'node:test'
import { checkContact } from './check-contact-ready.mjs'

const env = {
  TURNSTILE_SITEKEY: '0x' + 'k'.repeat(22),
  AWS_PROFILE: 'example', AWS_REGION: 'us-east-1',
  CONTACT_SENDER: 'form@example.com', CONTACT_RECIPIENT: 'inbox@example.org',
}

function fixtures() {
  return {
    'describe-stacks': { Stacks: [{ StackStatus: 'UPDATE_COMPLETE' }] },
    'get-account': { SendingEnabled: true, ProductionAccessEnabled: false,
      SendQuota: { MaxSendRate: 1, Max24HourSend: 200, SentLast24Hours: 3 } },
    'example.com': { VerifiedForSendingStatus: true, DkimAttributes: { SigningEnabled: true, Status: 'SUCCESS' } },
    'example.org': null,
    'inbox@example.org': { VerifiedForSendingStatus: true },
    'describe-parameters': { Parameters: [{ Name: '/obsidian-cube/contact/hash-key', Type: 'SecureString' },
      { Name: '/obsidian-cube/contact/turnstile-secret', Type: 'SecureString' }] },
  }
}
function reader(data) {
  return (_, operation, flag, value) => {
    const key = flag === '--email-identity' ? value : operation
    assert.ok(Object.hasOwn(data, key), 'Unexpected AWS call')
    return data[key]
  }
}

test('checks the sandbox recipient and quota without sending or reading the key', () => {
  assert.deepEqual(checkContact(env, reader(fixtures())), { sandbox: true, remaining24h: 197, sendRate: 1 })
})
test('a verified sender domain also covers a recipient on that domain', () => {
  checkContact({ ...env, CONTACT_RECIPIENT: 'contact@example.com' }, reader(fixtures()))
})
test('production does not need a verified recipient', () => {
  const data = fixtures()
  data['get-account'].ProductionAccessEnabled = true
  delete data['example.org']
  assert.equal(checkContact(env, reader(data)).sandbox, false)
})
test('requires deliberate local configuration before making any calls', () => {
  assert.throws(() => checkContact({}, reader({})), /AWS_PROFILE/)
})
for (const [label, change, reason] of [
  ['incomplete stack', f => { f['describe-stacks'].Stacks = [] }, /stack/],
  ['disabled sending', f => { f['get-account'].SendingEnabled = false }, /SES/],
  ['no remaining quota', f => { f['get-account'].SendQuota.SentLast24Hours = 200 }, /quota/],
  ['unverified sandbox recipient', f => { f['inbox@example.org'] = null }, /recipient/],
  ['pending signing', f => { f['example.com'].DkimAttributes.Status = 'PENDING' }, /DKIM/],
  ['missing Turnstile', f => { f['describe-parameters'].Parameters.pop() }, /turnstile-secret/],
  ['wrong parameter type', f => { f['describe-parameters'].Parameters[0].Type = 'String' }, /SecureString/],
]) {
  test('rejects ' + label, () => {
    const data = fixtures()
    change(data)
    assert.throws(() => checkContact(env, reader(data)), reason)
  })
}

for (const key of ['CONTACT_SENDER', 'CONTACT_RECIPIENT']) {
  test(key + ' uses the synthesis constraints before reading AWS', () => {
    for (const value of [
      '*@example.com', 'a..b@example.com', 'a@-example.test', 'a@EXAMPLE.com',
      'x'.repeat(65) + '@example.com', 'a@' + 'a'.repeat(64) + '.com',
      'a@' + ('a'.repeat(63) + '.').repeat(4) + 'com',
    ]) {
      assert.throws(() => checkContact({ ...env, [key]: value }, reader({})), new RegExp(key))
    }
  })
}

test('the static behavior serves a disabled capability at the exact contact URL', () => {
  const handler = new Function(CLEAN_PATHS_CODE + '; return handler')()
  const { uri } = handler({ request: { uri: '/api/contact', headers: {} } })
  assert.equal(uri, '/api/contact')
  const body = readFileSync(new URL('../../public' + uri, import.meta.url), 'utf8')
  assert.deepEqual(JSON.parse(body), { contact: false })
})
