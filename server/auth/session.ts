import { randomBytes } from 'node:crypto'
import { ServiceUnavailableException } from '@nestjs/common'
import type { SessionUser } from './auth.service'
import type { LocalRequest } from './devBypass'

// Earlier examples may still be in local .env files.
const publicDefaults = new Set(['change-me-to-a-long-random-string', 'dev-insecure-secret-change-me'])

export function sessionSecret(configured?: string): string {
  const value = configured?.trim()
  if (!value || publicDefaults.has(value)) return randomBytes(32).toString('hex')
  return configured
}

type Operation = (done: (error?: unknown) => void) => void
export type SessionRequest = LocalRequest & {
  session?: { user?: SessionUser; regenerate?: Operation; save?: Operation; destroy?: Operation }
}

function complete(run: Operation): Promise<void> {
  return new Promise((resolve, reject) => run(error => error ? reject(error) : resolve()))
}

export async function promoteSession(req: SessionRequest, { username, stage }: SessionUser) {
  const previous = req.session
  try {
    if (!previous?.regenerate) throw new ServiceUnavailableException()
    await complete(done => previous.regenerate(done))
    const fresh = req.session
    if (!fresh || fresh === previous || !fresh.save || !fresh.destroy) throw new ServiceUnavailableException()
    fresh.user = { username, stage }
    await complete(done => fresh.save(done))
  } catch {
    // Detach before the error response so express-session cannot auto-save a
    // promotion. A store can report failure even after writing the new record.
    const failed = req.session
    delete req.session
    if (failed && failed !== previous && failed.destroy) {
      delete failed.user
      await complete(done => failed.destroy(done)).catch(() => undefined)
    }
    throw new ServiceUnavailableException()
  }
}
