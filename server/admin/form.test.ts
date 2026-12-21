/// <reference lib="dom" />
import { afterEach, expect, it, vi } from 'vitest'
import './form-kit.js'
import './form-fields.js'
import './form-media.js'
import './form.js'

interface Editor {
  create(root: HTMLElement, schema: unknown, initial: unknown, options?: unknown): { value(): unknown }
}
const { SchemaForm } = window as Window & typeof globalThis & { SchemaForm: Editor }
afterEach(() => document.body.replaceChildren())

it('restores the optional template after falling back to the example', () => {
  const option = { type: 'object', properties: { kind: { const: 'catalog' }, title: { type: 'string' } } }
  const schema = { type: 'object', properties: { composition: { oneOf: [option] } } }
  const initial = { composition: { kind: 'catalog', title: 'Original' } }
  const form = SchemaForm.create(document.body, schema, initial)
  function select(value: string) {
    const field = document.querySelector('select')!
    field.value = value
    field.dispatchEvent(new Event('change'))
  }
  select('')
  expect(form.value()).toEqual({})
  select('catalog')
  expect(form.value()).toEqual(initial)
})

it('does not apply a delayed image to the next row after reordering', async () => {
  let finish!: (value: unknown) => void
  const upload = vi.fn(() => new Promise((resolve) => { finish = resolve }))
  const row = { type: 'object', properties: { image: { type: 'object', widget: 'media' } } }
  const schema = { type: 'array', items: row }
  const form = SchemaForm.create(document.body, schema, [{ id: 1 }, { id: 2 }], { media: { upload } })
  const input = document.querySelector('input[type=file]')!
  Object.defineProperty(input, 'files', { value: [new File(['sample'], 'image.webp')] })
  input.dispatchEvent(new Event('change'))
  expect(upload).toHaveBeenCalledOnce()
  document.querySelector<HTMLButtonElement>('button[title=Bajar]')!.click()
  finish({ src: 'sample.webp', width: 1, height: 1 })
  await upload.mock.results[0].value
  expect(form.value()).toEqual([{ id: 2 }, { id: 1 }])
})
