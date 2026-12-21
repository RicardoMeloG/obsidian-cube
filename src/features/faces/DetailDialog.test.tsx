import { act, createRef } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import exampleEn from '../../../public/content/site.example.en.json'
import exampleEs from '../../../public/content/site.example.es.json'
import { SiteContentSchema } from '@/kernel/siteContent'
import { DetailDialog } from './DetailDialog'

// Spec 025, acceptance 1: a face without blocks renders its dialog as before.
// The snapshots were taken on the dialog before the blocks were built (S1) and
// are committed; the build of the blocks (S3) must leave them unchanged.
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

beforeAll(() => {
  // jsdom has no modal dialogs; the snapshot is about the markup, not the top layer.
  HTMLDialogElement.prototype.showModal ??= function showModal(this: HTMLDialogElement) {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close ??= function close(this: HTMLDialogElement) {
    this.removeAttribute('open')
  }
})

let container: HTMLDivElement | null = null
afterEach(() => {
  container?.remove()
  container = null
})

function render(detail: Parameters<typeof DetailDialog>[0]['detail'], faceLabel: string): string {
  container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  act(() => root.render(<DetailDialog detail={detail} faceLabel={faceLabel} closeLabel="Close" onClose={() => {}} restoreFocusRef={createRef()} />))
  const html = container.innerHTML
  act(() => root.unmount())
  return html
}

describe('the detail dialog of every example face, without blocks', () => {
  for (const [locale, example] of [['en', exampleEn], ['es', exampleEs]] as const) {
    for (const section of SiteContentSchema.parse(example).sections) {
      if (!section.detail) continue
      it(`${locale} ${section.id}`, () => {
        expect(render(section.detail!, section.label)).toMatchSnapshot()
      })
    }
  }
})

describe('detail dialog dismissal', () => {
  function open() {
    container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    const close = vi.fn(() => root.render(null))
    act(() => root.render(
      <DetailDialog
        detail={{ title: 'Title', summary: 'Summary' }}
        faceLabel="Face"
        closeLabel="Close"
        onClose={close}
        restoreFocusRef={createRef()}
      />,
    ))
    const dialog = container.querySelector('dialog')!
    return { dialog, close, unmount: () => act(() => root.unmount()) }
  }

  it('keeps the modal active until the exit ends and coalesces repeated dismissals', async () => {
    const { dialog, close, unmount } = open()
    let finish!: () => void
    const finished = new Promise<void>((resolve) => { finish = resolve })
    Object.defineProperty(dialog, 'getAnimations', { value: () => [{ finished }] })
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }))
      dialog.querySelector('button')!.click()
    })
    expect(dialog.dataset.closing).toBe('true')
    expect(dialog.open).toBe(true)
    expect(document.documentElement.style.overflow).toBe('hidden')
    expect(close).not.toHaveBeenCalled()
    await act(async () => finish())
    expect(close).toHaveBeenCalledOnce()
    expect(dialog.isConnected).toBe(false)
    unmount()
  })

  it('closes immediately when motion is disabled', () => {
    const { dialog, close, unmount } = open()
    Object.defineProperty(dialog, 'getAnimations', { value: () => [] })
    act(() => dialog.querySelector('button')!.click())
    expect(close).toHaveBeenCalledOnce()
    unmount()
  })

  it('finishes a backdrop dismissal even if the transition is cancelled', async () => {
    const { dialog, close, unmount } = open()
    Object.defineProperty(dialog, 'getAnimations', { value: () => [{ finished: Promise.reject(new Error('cancelled')) }] })
    await act(async () => {
      dialog.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: -1 }))
    })
    expect(close).toHaveBeenCalledOnce()
    unmount()
  })
})
