import { act, createRef } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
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
