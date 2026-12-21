// @vitest-environment jsdom
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { interfaceCopy } from '@/features/content/copy'
import { slotValues, TEMPLATE_BUDGETS } from '@/kernel/publishRules'
import { getDefaultSiteContent, normalizeSections } from '@/kernel/siteContent'
import { getDefaultVisualContent, resolveSections } from '@/kernel/visualContent'
import { StageComposition } from './StageComposition'

// Every text slot a template declares reaches the page: a slot the admin lets
// the owner fill but no component shows would be silent loss (spec 011, AD-01).
const text = (html: string) => {
  const element = document.createElement('div')
  element.innerHTML = html
  return element.textContent ?? ''
}

describe('stage compositions', () => {
  for (const locale of ['en', 'es'] as const) {
    const content = getDefaultSiteContent(locale)
    const faces = resolveSections(normalizeSections(content.sections, locale), getDefaultVisualContent())

    it(`labels the featured repository in ${locale} without adding a second link`, () => {
      const face = structuredClone(faces.find((item) => item.composition.template === 'showcase')!)
      if (face.composition.template !== 'showcase') throw new Error('Missing showcase')
      const { featured } = face.composition
      const copy = interfaceCopy(locale)
      const render = () => {
        const root = document.createElement('div')
        root.innerHTML = renderToStaticMarkup(<StageComposition face={face} counter="01 / 06" onOpenDetail={() => {}} copy={copy} />)
        return root.querySelector('.sh-featured')!
      }
      expect(render().querySelector('.sh-repo')).toBeNull()
      featured.chips = []
      featured.text = '<span><b>3</b> demos</span> <span><b>2</b> tests</span>'
      const project = render()
      expect(project.matches('a[target="_blank"][rel="noreferrer"]')).toBe(true)
      expect(project.getAttribute('href')).toBe(featured.href)
      expect(project.querySelector('a')).toBeNull()
      expect(project.querySelector('p')?.textContent).toBe('3 demos 2 tests')
      expect(project.querySelector('.sh-repo')?.textContent).toBe(copy.viewCode)
      featured.href = 'https://github.com.example.org/demo'
      expect(render().querySelector('.sh-repo')).toBeNull()
      delete featured.href
      expect(render().querySelector('.sh-repo, .sh-featured__go')).toBeNull()
    })

    for (const face of faces) {
      it(`show every text slot of ${face.composition.template} (${face.id}, ${locale})`, () => {
        const shown = text(renderToStaticMarkup(<StageComposition face={face} counter="01 / 06" onOpenDetail={() => {}} />))
        for (const slot of Object.keys(TEMPLATE_BUDGETS[face.composition.template].chars)) {
          // The image's alt text is an attribute, not visible text.
          if (slot.endsWith('.alt')) continue
          const values = slotValues(face.composition, slot).map((found) => text(String(found.value)))
          // A catalog shows the selected item's sheet; the rest only by name.
          const required = face.composition.template === 'catalog' && slot.startsWith('items[]') && !/\.(name|meta|status)$/.test(slot) ? values.slice(0, 1) : values
          for (const value of required) expect(shown, `${slot}: ${value}`).toContain(value)
        }
        if (face.eyebrow) expect(shown).toContain(face.eyebrow)
        if (face.ctaPrimary) expect(shown).toContain(face.ctaPrimary.label)
      })
    }
  }

  // No data, no block: a case without its map and items without images show
  // neither, rather than an empty frame (2026-10-16).
  it('leave out the blocks the owner has no data for', () => {
    const faces = resolveSections(normalizeSections(getDefaultSiteContent('en').sections, 'en'), getDefaultVisualContent())
    const render = (template: 'case' | 'catalog') => {
      const face = structuredClone(faces.find((candidate) => candidate.composition.template === template)!)
      const composition = face.composition
      if (composition.template === 'case') delete composition.map
      if (composition.template === 'catalog') for (const item of composition.items) delete item.image
      return renderToStaticMarkup(<StageComposition face={face} counter="01 / 06" onOpenDetail={() => {}} />)
    }
    expect(render('case')).not.toContain('cs-map')
    const catalog = render('catalog')
    expect(catalog).not.toContain('<img')
    expect(catalog).not.toContain('ca-shot')
  })

  // dp-06: the site renders with the tolerant contract, so a content link the
  // publish rules would refuse can still arrive. No template turns it into a
  // clickable link.
  it('never render a script target as a link, in any template or call to action', () => {
    const hostile = (value: unknown): unknown => {
      if (Array.isArray(value)) return value.map(hostile)
      if (value === null || typeof value !== 'object') return value
      return Object.fromEntries(Object.entries(value).map(([key, child]) => [key, key === 'href' ? 'javascript:alert(1)' : hostile(child)]))
    }
    const faces = resolveSections(normalizeSections(getDefaultSiteContent('en').sections, 'en'), getDefaultVisualContent())
    for (const face of faces) {
      const html = renderToStaticMarkup(<StageComposition face={hostile(face) as typeof face} counter="01 / 06" onOpenDetail={() => {}} />)
      expect(html, face.composition.template).not.toContain('javascript:')
    }
  })

  // A face may have no eyebrow (spec 023, D-2): no empty paragraph, the counter stays.
  it('render no eyebrow for a face without one, and keep the counter', () => {
    const faces = resolveSections(normalizeSections(getDefaultSiteContent('es').sections, 'es'), getDefaultVisualContent())
    const face = { ...faces[0], eyebrow: '' }
    const html = renderToStaticMarkup(<StageComposition face={face} counter="01 / 06" onOpenDetail={() => {}} />)
    expect(html).not.toContain('st-eyebrow')
    expect(html).toContain('01 / 06')
  })
})
