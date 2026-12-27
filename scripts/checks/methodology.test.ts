// @vitest-environment node
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { markdownLinks, renderMarkdown, repositoryPath } from '../../src/kernel/seo/methodologyMarkdown'

// The methodology page's text (spec 022): every repository link names a file
// or a folder that git tracks (exact case, unlike the disk on Windows), the two languages cite the same evidence, and the
// numbers are placeholders the build counts. Commit links are not checked.
const tracked = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' }).split('\0').filter(Boolean)
const text = (locale: string) => readFileSync(`docs/methodology/methodology.${locale}.md`, 'utf8')
const shape = (markdown: string) =>
  markdown
    .split(/\r?\n/)
    .map((line) => /^(#{1,3} |- |\d+\. |\{\{figure:\w+\}\})/.exec(line)?.[1])
    .filter(Boolean)

describe.each(['en', 'es'])('methodology.%s.md', (locale) => {
  const links = markdownLinks(text(locale))

  it('stays in the Markdown subset', () => {
    const values = { specs: '1', audits: '1', adrs: '1' }
    expect(() => renderMarkdown(text(locale), { repositoryUrl: 'https://example.org/repo', values, figures: { loop: '' } })).not.toThrow()
  })

  it('links files and folders that git tracks', () => {
    const paths = links.flatMap((href) => repositoryPath(href) ?? [])
    expect(paths.length).toBeGreaterThan(0)
    const broken = paths.filter((path) => (path.endsWith('/') ? !tracked.some((file) => file.startsWith(path)) : !tracked.includes(path)))
    expect(broken).toEqual([])
  })

  it('never types a count', () => {
    expect(text(locale)).not.toMatch(/\b\d+ (specs|audits|auditorías|ADRs?|decisiones|architecture decisions|tests|checks)\b/i)
  })
})

describe('the two languages', () => {
  it('cite the same evidence, with the same structure', () => {
    expect(markdownLinks(text('es'))).toEqual(markdownLinks(text('en')))
    expect(shape(text('es'))).toEqual(shape(text('en')))
  })
})

describe('the gap the page admits', () => {
  // The page names the specs without an audit on file: exactly those, read
  // from what git tracks, so a new spec without one makes the page's claim
  // fail here instead of going live untrue (spec 016 added its audit).
  it('lists exactly the specs without an audit on file', () => {
    const specs = [...new Set(tracked.filter((file) => /^specs\/\d{3}-[^/]+\//.test(file)).map((file) => file.split('/')[1]))]
    const withoutAudit = specs.filter((folder) => !tracked.some((file) => file.startsWith(`specs/${folder}/audit-`)))
    expect(withoutAudit).toEqual(['009-cube-intro', '028-codex-review'])
    expect(text('en')).toContain('two specs (009 and 028) have no audit on file')
    expect(text('es')).toContain('dos specs (009 y 028) no tienen auditoría archivada')
  })
})

describe('methodology.html', () => {
  it('has no script and no inline style (the content security policy)', () => {
    expect(readFileSync('methodology.html', 'utf8')).not.toMatch(/<script|<style|\sstyle=/)
  })
})
