// @vitest-environment node
import { once } from 'node:events'
import { HttpException, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common'
import express from 'express'
import session from 'express-session'
import { afterEach, expect, it, vi } from 'vitest'
import { AuthController } from './auth.controller'
import type { AuthService } from './auth.service'
import { sessionSecret } from './session'
import type { SessionRequest } from './session'

afterEach(() => vi.unstubAllEnvs())

it('generates an ephemeral secret for missing, blank or public defaults', () => {
  const generated = [
    undefined, '', '   ', ' change-me-to-a-long-random-string ', 'dev-insecure-secret-change-me',
  ].map(sessionSecret)
  for (const value of generated) expect(value).toMatch(/^[a-f0-9]{64}$/)
  expect(new Set(generated).size).toBe(generated.length)
  expect(sessionSecret('  explicit  ')).toBe('  explicit  ')
})

function setup() {
  const auth = {
    login: vi.fn().mockResolvedValue({
      user: { username: 'owner', stage: 'password', extra: true }, mfaRequired: true, enrollRequired: false,
    }),
    verifyMfa: vi.fn(),
    verifyEnrollment: vi.fn(),
  }
  return { auth, controller: new AuthController(auth as unknown as AuthService) }
}

it('fails closed without middleware, on regeneration error or if the session was reused', async () => {
  const { controller } = setup()
  for (const session of [undefined, {}, { regenerate: done => done(new Error()) }, { regenerate: done => done() }]) {
    const req: SessionRequest = { headers: {}, session }
    await expect(controller.login(req, {})).rejects.toThrow(ServiceUnavailableException)
    expect(req.session).toBeUndefined()
  }
})

it.each(['login', 'mfa', 'enrollVerify'] as const)('does not rotate after rejected %s', async step => {
  const { auth, controller } = setup()
  const regenerate = vi.fn()
  const req: SessionRequest = {
    headers: {}, session: { user: { username: 'owner', stage: 'password' }, regenerate },
  }
  const method = { login: auth.login, mfa: auth.verifyMfa, enrollVerify: auth.verifyEnrollment }[step]
  method.mockRejectedValueOnce(new UnauthorizedException())
  await expect(controller[step](req, {})).rejects.toThrow(UnauthorizedException)
  expect(regenerate).not.toHaveBeenCalled()
  expect(req.session.user.stage).toBe('password')
})

it('keeps only the authenticated fields on a new session and waits for the store', async () => {
  const { controller } = setup()
  let finish: () => void
  const saved = new Promise<void>(resolve => {
    finish = resolve
  })
  const fresh = { save: vi.fn(done => saved.then(() => done())), destroy: vi.fn() }
  const req: SessionRequest = { headers: {}, session: {
    regenerate: done => {
      req.session = fresh
      done()
    },
  } }
  const response = vi.fn()
  const request = controller.login(req, {}).then(response)
  await vi.waitFor(() => expect(fresh.save).toHaveBeenCalledOnce())
  expect(response).not.toHaveBeenCalled()
  expect(req.session.user).toEqual({ username: 'owner', stage: 'password' })
  finish()
  await request
  expect(response).toHaveBeenCalledOnce()
})

it('rejects a replacement session with no save method and detaches it even if cleanup fails', async () => {
  const { controller } = setup()
  const destroy = vi.fn(done => done(new Error('store unavailable')))
  const req: SessionRequest = { headers: {}, session: {
    regenerate: done => {
      req.session = { destroy }
      done()
    },
  } }
  await expect(controller.login(req, {})).rejects.toThrow(ServiceUnavailableException)
  expect(req.session).toBeUndefined()
  expect(destroy).toHaveBeenCalledOnce()
})

// Run real express-session middleware and the controller on an ephemeral
// loopback port. Only the credentials service is replaced.
type RequestLocal = (path: string, cookie?: string) => Promise<Response>

async function withServer(check: (request: RequestLocal, store: session.MemoryStore) => Promise<void>) {
  vi.stubEnv('ADMIN_AUTH', 'on')
  const { controller } = setup()
  const store = new session.MemoryStore()
  const app = express()
  app.use(session({ store, secret: sessionSecret(), resave: false, saveUninitialized: false }))
  for (const path of ['login', 'mfa', 'enrollVerify', 'me', 'logout'] as const) {
    app.post('/' + path, async (req, res) => {
      try {
        res.json(await controller[path](req, {}))
      } catch (error) {
        res.sendStatus(error instanceof HttpException ? error.getStatus() : 500)
      }
    })
  }
  const server = app.listen(0, '127.0.0.1')
  try {
    await once(server, 'listening')
    const address = server.address()
    if (!address || typeof address === 'string') throw new Error('No local port')
    await check((path, cookie) => fetch('http://127.0.0.1:' + address.port + '/' + path, {
      method: 'POST', headers: cookie ? { cookie } : {},
    }), store)
  } finally {
    server.close()
    server.closeAllConnections()
  }
}

async function readCookie(response: Response) {
  expect(response.status).toBe(200)
  expect(await response.json()).toMatchObject({ ok: true })
  const cookie = response.headers.get('set-cookie')?.split(';')[0]
  if (!cookie) throw new Error('Missing session cookie')
  return cookie
}

it.each(['mfa', 'enrollVerify'])('rotates after password and %s, invalidating earlier cookies', async step => {
  await withServer(async request => {
    const me = async (cookie: string) => (await request('me', cookie)).json()
    const partial = { authenticated: false, stage: 'password', username: 'owner' }
    const anonymous = { authenticated: false, stage: null, username: null }
    const first = await readCookie(await request('login'))
    expect(await me(first)).toEqual(partial)
    const second = await readCookie(await request('login', first))
    expect(first === second).toBe(false)
    expect(await me(first)).toEqual(anonymous)
    expect(await me(second)).toEqual(partial)
    const full = await readCookie(await request(step, second))
    expect(second === full).toBe(false)
    expect(await me(second)).toEqual(anonymous)
    expect(await me(full)).toEqual({ authenticated: true, stage: 'full', username: 'owner' })
    expect((await request('logout', full)).ok).toBe(true)
    expect(await me(full)).toEqual(anonymous)
  })
})

it('removes a failed promotion even if the store wrote before reporting an error', async () => {
  await withServer(async (request, store) => {
    const partial = await readCookie(await request('login'))
    const write = store.set.bind(store)
    const save = vi.spyOn(store, 'set').mockImplementationOnce((id, data, done) => {
      write(id, data, () => done(new Error('failed')))
    })
    const response = await request('mfa', partial)
    expect(response.status).toBe(503)
    expect(response.headers.has('set-cookie')).toBe(false)
    expect(save).toHaveBeenCalledTimes(1)
    const count = await new Promise<number>((resolve, reject) => {
      store.length((error, length) => error ? reject(error) : resolve(length))
    })
    expect(count).toBe(0)
  })
})
