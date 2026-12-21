// Only the receiver talks to Siteverify. Never forward contact fields.
export async function verifyTurnstile(fetcher, secret, token, ip, origin, hash) {
  if (secret?.Type !== 'SecureString' || typeof secret.Value !== 'string' ||
      !/^0x[A-Za-z0-9_-]{20,128}$/.test(secret.Value)) throw new Error('Missing Turnstile secret')
  const response = await fetcher('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    body: new URLSearchParams({ secret: secret.Value, response: token, remoteip: ip }),
    redirect: 'error',
    signal: AbortSignal.timeout(3500),
  })
  if (!response.ok) throw new Error('Verification unavailable')
  const data = await response.json()
  return data?.success === true && data.hostname === new URL(origin).hostname &&
    data.action === 'contact' && data.cdata === hash
}
