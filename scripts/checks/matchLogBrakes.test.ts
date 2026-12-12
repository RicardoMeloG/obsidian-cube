// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { createRequire } from 'node:module'
import { createBrakes, KEY_TTL_MS, PER_IP_LIMIT, PER_IP_WINDOW_MS, PER_SECOND, viewerIp } from '../../infra/lambda/match-log/brakes.mjs'

const require = createRequire(import.meta.url)
const { VIEWER_IP_CODE, VIEWER_IP_HEADER } = require('../../infra/edge/viewer-ip.cjs') as { VIEWER_IP_CODE: string; VIEWER_IP_HEADER: string }

// The match-log receiver's write brakes (spec 016, P-1; owner, 2026-11-21; matches, not sends, since spec 026).
describe('match log brakes', () => {
  it('the edge writes the connection address over anything the client sent', () => {
    const handler = new Function(`${VIEWER_IP_CODE}; return handler;`)() as (event: unknown) => { headers: Record<string, { value: string }> }
    const forged = { value: '192.0.2.1', multiValue: [{ value: '192.0.2.1' }, { value: '192.0.2.2' }] }
    const out = handler({ viewer: { ip: '203.0.113.9' }, request: { headers: { [VIEWER_IP_HEADER]: forged, 'x-forwarded-for': { value: '192.0.2.1' } } } }) as { headers: Record<string, { value: string; multiValue?: unknown }> }
    expect(out.headers[VIEWER_IP_HEADER]?.value).toBe('203.0.113.9')
    expect(out.headers[VIEWER_IP_HEADER]?.multiValue).toBeUndefined() // a repeated header does not survive
  })

  it('the receiver reads only that header, never X-Forwarded-For', () => {
    expect(viewerIp({ [VIEWER_IP_HEADER]: '203.0.113.9', 'x-forwarded-for': '192.0.2.1' })).toBe('203.0.113.9')
    expect(viewerIp({ 'X-Viewer-Ip': ' 2001:db8::1 ' })).toBe('2001:db8::1')
    expect(viewerIp({ 'x-forwarded-for': '192.0.2.1' })).toBeNull()
    expect(viewerIp({})).toBeNull()
  })

  // One send of a match whose write succeeds: by default a new key with one wave and no result.
  type Brakes = ReturnType<typeof createBrakes>
  const send = (brakes: Brakes, ip: string | null, key: string, now: number, waves = 1, result = false) => {
    const version = { ip, key, waves, result }
    const refusal = brakes.take(version, now)
    if (!refusal) brakes.stored(version, now)
    return refusal
  }

  it('lets one address start PER_IP_LIMIT matches in the window, then refuses new ones until the oldest ages out', () => {
    const brakes = createBrakes()
    let now = 1_000_000
    for (let i = 0; i < PER_IP_LIMIT; i += 1) {
      expect(send(brakes, '203.0.113.9', `match-${i}`, now)).toBeNull()
      now += 2000 // apart, so the per-second limit does not interfere
    }
    const refused = send(brakes, '203.0.113.9', 'match-new', now)
    expect(refused?.status).toBe(429)
    expect(refused?.reason).toMatch(/matches from this address/)
    expect(refused?.retryAfter).toBeGreaterThan(0)
    expect(send(brakes, '198.51.100.7', 'other', now)).toBeNull() // another address is unaffected
    expect(send(brakes, '203.0.113.9', 'match-new', 1_000_000 + PER_IP_WINDOW_MS)).toBeNull()
  })

  it('stores every send of a full match that grows, and answers 409 to the restart that repeats it (spec 026)', () => {
    const brakes = createBrakes()
    let now = 2_000_000
    for (let wave = 1; wave <= 40; wave += 1) {
      expect(send(brakes, '203.0.113.9', 'long-match', now, wave)).toBeNull() // one send each time a wave ends
      now += 10_000
    }
    expect(send(brakes, '203.0.113.9', 'long-match', now, 40, true)).toBeNull() // the end adds the result
    now += 5_000
    expect(send(brakes, '203.0.113.9', 'long-match', now, 40, true)).toEqual({ status: 409, reason: 'nothing new in this version' }) // the restart's repeat
  })

  it('players behind one address are counted by their matches, not their sends (spec 026)', () => {
    const brakes = createBrakes()
    let now = 3_000_000
    for (let wave = 1; wave <= 20; wave += 1) {
      for (const player of ['a', 'b', 'c', 'd']) {
        expect(send(brakes, '203.0.113.9', `match-${player}`, now, wave)).toBeNull()
        now += 7_500 // four players, one send every 30 seconds each
      }
    }
    expect(brakes.trackedKeys()).toBe(4)
  })

  it('a stale version after a newer one is not written (spec 026)', () => {
    const brakes = createBrakes()
    expect(send(brakes, '203.0.113.9', 'k', 0, 5)).toBeNull()
    expect(send(brakes, '203.0.113.9', 'k', 2000, 4)?.status).toBe(409)
    expect(send(brakes, '203.0.113.9', 'k', 4000, 5)?.status).toBe(409)
    expect(send(brakes, '203.0.113.9', 'k', 6000, 5, true)).toBeNull() // the result is new
    expect(send(brakes, '203.0.113.9', 'k', 8000, 4, false)?.status).toBe(409) // and is never lost
  })

  it('a finished match is final: a version with more waves and no result does not replace it', () => {
    const brakes = createBrakes()
    expect(send(brakes, 'a', 'k', 0, 10, true)).toBeNull()
    expect(send(brakes, 'a', 'k', 2000, 11, false)?.status).toBe(409)
    expect(send(brakes, 'a', 'k', 4000, 11, true)?.status).toBe(409)
  })

  it('a result with fewer waves than the stored version does not replace it', () => {
    const brakes = createBrakes()
    expect(send(brakes, 'a', 'k', 0, 9)).toBeNull()
    expect(send(brakes, 'a', 'k', 2000, 8, true)?.status).toBe(409)
    expect(send(brakes, 'a', 'k', 4000, 9, true)).toBeNull() // the same waves with the result are welcome
  })

  it('a failed first write costs its address no new-match slot', () => {
    const brakes = createBrakes({ perIpLimit: 1 })
    const first = { ip: 'a', key: 'k', waves: 1, result: false }
    expect(brakes.take(first, 0)).toBeNull() // the write fails: no stored()
    expect(brakes.take(first, 2000)).toBeNull() // so the address still has its slot
    expect(brakes.trackedIps()).toBe(0)
  })

  it('a version whose write failed is welcome again, so the restart can still store the result', () => {
    const brakes = createBrakes()
    expect(send(brakes, 'a', 'k', 0, 7)).toBeNull()
    const last = { ip: 'a', key: 'k', waves: 8, result: true }
    expect(brakes.take(last, 2000)).toBeNull() // the write to S3 then fails: no stored()
    expect(send(brakes, 'a', 'k', 4000, 8, true)).toBeNull() // the restart's repeat carries the same version
  })

  it('a known match updates from another address without counting as a new one there', () => {
    const brakes = createBrakes({ perIpLimit: 1 })
    expect(send(brakes, 'a', 'k', 0, 1)).toBeNull()
    expect(send(brakes, 'b', 'k', 2000, 2)).toBeNull() // the player's address changed mid-match
    expect(send(brakes, 'b', 'other', 4000)).toBeNull() // so b still has its one new match
  })

  it('an address leaves memory when its window ends, and a key two hours after its last write, whoever calls next (spec 026)', () => {
    const brakes = createBrakes({ perSecond: 1_000_000 })
    send(brakes, '203.0.113.9', 'k1', 0)
    send(brakes, '198.51.100.7', 'k2', 1000)
    expect(brakes.trackedIps()).toBe(2)
    send(brakes, '192.0.2.1', 'k3', PER_IP_WINDOW_MS + 500) // after the first window, before the second
    expect(brakes.trackedIps()).toBe(2)
    send(brakes, '192.0.2.1', 'k3', PER_IP_WINDOW_MS + 2000, 2) // a known key from a live address
    expect(brakes.trackedIps()).toBe(1)
    expect(brakes.trackedKeys()).toBe(3)
    send(brakes, null, 'k4', KEY_TTL_MS + PER_IP_WINDOW_MS + 3000)
    expect(brakes.trackedIps()).toBe(0)
    expect(brakes.trackedKeys()).toBe(1) // only k4
  })

  it('a key past its two hours counts as a new match once more', () => {
    const brakes = createBrakes({ perIpLimit: 1, perIpWindowMs: 3 * KEY_TTL_MS })
    expect(send(brakes, 'a', 'k', 0, 1)).toBeNull()
    expect(send(brakes, 'a', 'k', KEY_TTL_MS, 2)?.reason).toMatch(/matches from this address/) // forgotten, so new, and a is spent
  })

  it('caps all writes at PER_SECOND a second, whatever the addresses and keys', () => {
    const brakes = createBrakes()
    const now = 5_000_000
    for (let i = 0; i < PER_SECOND; i += 1) expect(send(brakes, `198.51.100.${i}`, `k${i}`, now)).toBeNull()
    expect(send(brakes, '198.51.100.200', 'k200', now)?.status).toBe(429)
    expect(send(brakes, null, 'k201', now)?.status).toBe(429) // no IP still counts in the total
    expect(send(brakes, '198.51.100.0', 'k0', now, 2)?.status).toBe(429) // a known match too
    expect(send(brakes, '198.51.100.200', 'k200', now + 1000)).toBeNull()
  })

  it('a total refusal does not count against the address or remember the key', () => {
    const brakes = createBrakes({ perSecond: 1, perIpLimit: 1 })
    expect(send(brakes, 'a', 'ka', 0)).toBeNull()
    expect(send(brakes, 'b', 'kb', 10)?.reason).toMatch(/too many writes/) // refused by the total
    expect(send(brakes, 'b', 'kb', 1000)).toBeNull() // so b still has its one match, and kb is new
    expect(send(brakes, 'b', 'kc', 2000)?.reason).toMatch(/this address/) // and now it is spent
  })

  it('a refusal of the address or of a version that adds nothing does not use a slot of the total', () => {
    const brakes = createBrakes({ perSecond: 2, perIpLimit: 1 })
    expect(send(brakes, 'a', 'k1', 0)).toBeNull()
    expect(send(brakes, 'a', 'k2', 10)?.reason).toMatch(/this address/)
    expect(send(brakes, 'a', 'k1', 20)?.status).toBe(409)
    expect(send(brakes, 'b', 'k3', 30)).toBeNull() // the second slot of the second is still free
  })

  it('both maps stay bounded and forget the least recent first', () => {
    const brakes = createBrakes({ perSecond: 1_000_000, perIpLimit: 1, maxTrackedIps: 3, maxTrackedKeys: 3 })
    send(brakes, 'first', 'k1', 0)
    send(brakes, 'second', 'k2', 1)
    send(brakes, 'third', 'k3', 2)
    send(brakes, 'second', 'k2b', 3) // refused, but still known
    send(brakes, 'fourth', 'k4', 4) // pushes out the least recently used: first, and k1
    expect(brakes.trackedIps()).toBe(3)
    expect(brakes.trackedKeys()).toBe(3)
    expect(send(brakes, 'first', 'k5', 5)).toBeNull() // forgotten, so allowed again
    expect(send(brakes, 'fourth', 'k6', 6)?.reason).toMatch(/this address/) // remembered
    expect(send(brakes, 'x', 'k1', 7)).toBeNull() // k1 was forgotten: the same version is a new match, not a 409
  })

})
