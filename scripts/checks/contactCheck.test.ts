// @vitest-environment node
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { describe, expect, it, vi } from 'vitest'

const source = readFileSync(new URL('../../public/contact-check.js', import.meta.url), 'utf8')
const origin = 'https://example.com'

function loadWidget() {
  const postMessage = vi.fn()
  const parent = { postMessage }
  const render = vi.fn()
  runInNewContext(source, {
    window: { parent, turnstile: { render } }, parent, innerWidth: 400,
    location: { origin, hash: '#' + 'x'.repeat(20) + '.es.' + 'a'.repeat(64) },
    document: {
      documentElement: {}, body: { style: {} }, createElement: () => ({}),
      head: { append: (script: { onload: () => void }) => script.onload() },
    },
  })
  const options = render.mock.calls[0][1]
  return { options, postMessage }
}

describe('Contact verification frame (spec 027)', () => {
  it('reports a handled error to Turnstile and sends one failure to the form, even with late callbacks', () => {
    const { options, postMessage } = loadWidget()
    expect(options['error-callback']('600010')).toBe(true)
    expect(options['error-callback']('600010')).toBe(true)
    options['before-interactive-callback']()
    options.callback('late')
    expect(postMessage).toHaveBeenCalledExactlyOnceWith({ type: 'contact-check', token: null }, origin)
  })

  it('keeps the first successful result if the widget expires during the closing transition', () => {
    const { options, postMessage } = loadWidget()
    options['before-interactive-callback']()
    expect(postMessage).toHaveBeenCalledWith({ type: 'contact-interaction', compact: false }, origin)
    options.callback('proof')
    options['expired-callback']()
    expect(postMessage).toHaveBeenCalledTimes(2)
    expect(postMessage).toHaveBeenLastCalledWith({ type: 'contact-check', token: 'proof' }, origin)
  })
})
