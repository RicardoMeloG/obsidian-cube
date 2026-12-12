// Write brakes of the match-log receiver (spec 016, P-1; owner, 2026-11-21;
// counting matches since spec 026). Checked only for a log that would be
// written, all in the instance's memory:
//
// - In total: at most PER_SECOND writes a second per instance. With the
//   reserved concurrency of 3 that bounds S3 writes at 15 a second whatever
//   the number of IPs: the only brake on a flood from many addresses.
// - A known match: the game sends the whole log under one key each time a
//   wave ends, when the match ends and on a restart, so up to 42 sends (40
//   waves at most). A key this instance stored is written again only when
//   the log grows, with more waves, or when it brings the result with at
//   least the waves stored. A match
//   whose result is stored is over: nothing replaces it. A send that adds
//   nothing (a restart's repeat, a stale version) answers 409 and is not
//   written, so one match costs at most 41 writes and a late old version
//   never replaces a newer one on this instance. A key, and the new match it
//   counts against its address, are remembered only once its write succeeded
//   (`stored`), so a failed write costs no slot and leaves the same version
//   welcome again.
// - Per IP: one viewer cannot start more than PER_IP_LIMIT new matches in
//   PER_IP_WINDOW_MS. Counting matches, not sends, keeps players behind one
//   shared address (a carrier's, a classroom's) from using up each other's
//   sends (spec 026). The IP lives only in this map, for the window, and is
//   never written anywhere (spec 013, E-03).
//
// All are per instance: with three instances one IP could reach three times
// its limit, and an instance Lambda replaces starts empty, so the per-IP and
// per-key rules are soft bounds; the web ACL's rate per IP and the per-second
// brake are the hard ones. A refused write answers 429, or 409 for nothing new.

export const PER_IP_LIMIT = 10
export const PER_IP_WINDOW_MS = 10 * 60 * 1000
export const PER_SECOND = 5
// Both maps are bounded too, or a flood of distinct addresses or keys would grow them.
export const MAX_TRACKED_IPS = 5000
export const MAX_TRACKED_KEYS = 5000
// A key is forgotten this long after its last write; a longer match counts as new once more.
export const KEY_TTL_MS = 2 * 60 * 60 * 1000

/** The viewer's IP, as the edge saw the connection: the header the
 *  viewer-request function of the receiver's behaviour writes
 *  (infra/edge/viewer-ip.cjs), replacing whatever a client sent under that
 *  name. Not X-Forwarded-For: behind the function URL it arrives as the
 *  client sent it, so it can be forged (2026-11-21). Null when absent. */
export function viewerIp(headers) {
  const value = Object.entries(headers ?? {}).find(([name]) => name.toLowerCase() === 'x-viewer-ip')?.[1]
  return typeof value === 'string' && value.trim() ? value.trim() : null
}

// Drops, oldest first, the entries whose last use is `maxAgeMs` or more ago.
// Entries are kept in order of last use (re-inserted on every use), so the
// sweep stops at the first live one.
function sweep(map, lastUse, nowMs, maxAgeMs) {
  for (const [name, entry] of map) {
    if (nowMs - lastUse(entry) < maxAgeMs) break
    map.delete(name)
  }
}

// Re-inserts `name` as the most recently used, then drops the least recent past `max`.
function touch(map, name, entry, max) {
  map.delete(name)
  map.set(name, entry)
  if (map.size > max) map.delete(map.keys().next().value)
}

export function createBrakes({
  perIpLimit = PER_IP_LIMIT,
  perIpWindowMs = PER_IP_WINDOW_MS,
  perSecond = PER_SECOND,
  maxTrackedIps = MAX_TRACKED_IPS,
  maxTrackedKeys = MAX_TRACKED_KEYS,
  keyTtlMs = KEY_TTL_MS,
} = {}) {
  const startsByIp = new Map() // ip → timestamps of the new matches it started, oldest first
  const keys = new Map() // key → { waves, result, at } of its last stored version
  let second = -1
  let writesThisSecond = 0

  return {
    /** Takes a write if the brakes allow it; otherwise returns why not, and nothing is counted.
     *  The key and its address's new match are remembered only by `stored`, after the write succeeded.
     *  @param {{ ip: string | null, key: string, waves: number, result: boolean }} log
     *  @param {number} nowMs */
    take({ ip, key, waves, result }, nowMs) {
      // An address leaves memory when its window ends, whoever calls next (spec 026).
      sweep(startsByIp, (starts) => starts.at(-1), nowMs, perIpWindowMs)
      sweep(keys, (stored) => stored.at, nowMs, keyTtlMs)

      const thisSecond = Math.floor(nowMs / 1000)
      if (thisSecond !== second) {
        second = thisSecond
        writesThisSecond = 0
      }
      if (writesThisSecond >= perSecond) return { status: 429, reason: 'too many writes, try again shortly', retryAfter: 1 }

      const stored = keys.get(key)
      if (stored) {
        const grows = waves > stored.waves || (result && waves >= stored.waves)
        if (stored.result || !grows) return { status: 409, reason: 'nothing new in this version' }
      } else if (ip) {
        const recent = (startsByIp.get(ip) ?? []).filter((at) => nowMs - at < perIpWindowMs)
        if (recent.length >= perIpLimit) {
          startsByIp.set(ip, recent) // keeps its place: a refusal is not a use
          return { status: 429, reason: 'too many matches from this address', retryAfter: Math.ceil((recent[0] + perIpWindowMs - nowMs) / 1000) }
        }
      }
      writesThisSecond += 1
      return null
    },
    /** Remembers the version a write just stored: the waves and whether the match is over. */
    stored({ ip, key, waves, result }, nowMs) {
      const before = keys.get(key)
      if (!before && ip) {
        // A new match counts against its address once it is stored. An instance
        // answers one request at a time, so nothing ran between take and here.
        const recent = (startsByIp.get(ip) ?? []).filter((at) => nowMs - at < perIpWindowMs)
        recent.push(nowMs)
        touch(startsByIp, ip, recent, maxTrackedIps)
      }
      touch(keys, key, { waves: Math.max(waves, before?.waves ?? 0), result: result || Boolean(before?.result), at: nowMs }, maxTrackedKeys)
    },
    trackedIps: () => startsByIp.size,
    trackedKeys: () => keys.size,
  }
}
