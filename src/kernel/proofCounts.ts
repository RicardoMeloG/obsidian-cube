import type { SiteContent } from './siteContent'

// Resolve the same proof titles in the build's machine-readable pages and in
// the separately published document fetched by the app. Leave prose alone.
export function resolveProofCounts(site: SiteContent, tests: string): SiteContent {
  const sections = site.sections.map((section) => {
    const { composition } = section
    if (composition?.template !== 'showcase') return section
    const proofs = composition.proofs.map((proof) => ({ ...proof, title: proof.title.replaceAll('{{tests}}', tests) }))
    return { ...section, composition: { ...composition, proofs } }
  })
  return { ...site, sections }
}
