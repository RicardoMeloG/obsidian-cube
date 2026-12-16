// @vitest-environment node
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import visualExample from '../../public/content/visual.example.json'
import { contrastRatio } from '../../src/kernel/contrast'
import type { VisualContent } from '../../src/kernel/visualContent'
import { accentDistance, accentIssues, dialogSurface } from './accentRules'

// The accent warning of the detail charts (spec 025, §3.6).
const surface = dialogSurface(readFileSync('src/styles/tokens.css', 'utf8'))

describe('accentIssues', () => {
  it('reads the dialog surface from the tokens', () => {
    expect(surface).toBe('rgb(12 14 30)')
    expect(contrastRatio('#5b6472', 'rgb(12 14 30)')).toBeCloseTo(3.2, 2) // the context gray of the charts, measured in audit 2
  })

  it('warns for a near-neutral accent even when it passes the surface check', () => {
    const gray = /--color-chart-context:\s*([^;]+);/.exec(readFileSync('src/styles/tokens.css', 'utf8'))![1]
    expect(accentDistance(visualExample.faces.products.accent, gray)).toBeCloseTo(21.2, 1)
    expect(accentDistance(visualExample.faces.contact.accent, gray)).toBeCloseTo(38.8, 1)
    const visual = { ...visualExample, faces: { ...visualExample.faces, agentic: { ...visualExample.faces.agentic, accent: gray } } }
    expect(accentIssues(visual as unknown as VisualContent)).toEqual([
      { path: ['faces', 'agentic', 'accent'], message: expect.stringContaining('ΔE') },
    ])
  })

  it('every example accent clears 3:1 against the surface', () => {
    expect(accentIssues(visualExample as unknown as VisualContent, surface)).toEqual([])
  })

  it('warns on an accent under 3:1, naming the face', () => {
    const dark = { ...visualExample, faces: { ...visualExample.faces, security: { ...visualExample.faces.security, accent: '#2a2a40' } } }
    const [issue] = accentIssues(dark as unknown as VisualContent, surface)
    expect(issue.path).toEqual(['faces', 'security', 'accent'])
    expect(issue.message).toMatch(/violeta del sitio/)
  })
})
