import { afterEach, expect, it, vi } from 'vitest'
import { resolveProofCounts } from '@/kernel/proofCounts'
import { renderLlmsTxt, renderProfilePage } from '@/kernel/seo/renderMachine'
import { getDefaultSiteContent } from '@/kernel/siteContent'
import { loadSiteContent } from './loadContent'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

it.each(['es', 'en'] as const)('shows the same collected test count in the %s app and machine pages', async (locale) => {
  const site = structuredClone(getDefaultSiteContent(locale))
  const showcase = site.sections.find(({ id }) => id === 'agentic')?.composition
  if (showcase?.template !== 'showcase') throw new Error('Expected a showcase')
  const proof = showcase.proofs[1]
  proof.title = '{{tests}} cases'
  proof.text = 'Leave {{tests}} in prose'
  const built = resolveProofCounts(site, '123')
  expect(proof.title).toBe('{{tests}} cases')
  expect(renderLlmsTxt(built)).toContain('123 cases')
  expect(renderProfilePage(built)).toContain('123 cases')
  vi.stubEnv('VITE_TEST_COUNT', '123')
  vi.stubGlobal('fetch', async () => Response.json(site))
  const loaded = await loadSiteContent(locale)
  if (!loaded) throw new Error('Expected published content')
  expect(loaded).toEqual(built)
  expect(renderProfilePage(loaded)).toContain('Leave {{tests}} in prose')
})
