import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, expect, it, vi } from 'vitest'
import { contactCopy } from '@/features/content/contactCopy'
import ContactForm from './ContactForm'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  vi.useRealTimers()
  document.body.replaceChildren()
})

it.each(['name', 'subject', 'message'])('rejects blank %s before loading verification', async (field) => {
  const host = document.body.appendChild(document.createElement('div'))
  const root = createRoot(host)
  const fetch = vi.fn(async () => Response.json({ contact: true, preview: true, sitekey: '1x00000000000000000000AA' }))
  vi.stubGlobal('fetch', fetch)
  await act(async () => root.render(<ContactForm locale="en" />))
  const form = host.querySelector('form')!
  for (const [name, value] of Object.entries({ name: 'Name', email: 'qa@example.com', subject: 'Subject', message: 'Message' })) {
    const control = form.elements.namedItem(name) as HTMLInputElement
    control.value = name === field ? '    ' : value
  }
  await act(async () => form.requestSubmit())
  expect(form.querySelector('[role="status"]')?.textContent).toBe(contactCopy.en.invalid)
  expect(form.querySelector('iframe')).toBeNull()
  expect(fetch).toHaveBeenCalledTimes(1)
  act(() => root.unmount())
})
