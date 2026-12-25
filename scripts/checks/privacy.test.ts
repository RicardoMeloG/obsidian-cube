// @vitest-environment node
// check:privacy's allow-lists (spec 010, H-08a; spec 016, D-7): the site's
// security contact passes only in the two files it is published in, and no
// other address of its domain passes anywhere. The history is judged by file
// too. The address is put together here, so this file is not a third place
// that writes it.
import { describe, expect, it } from 'vitest'
import { changedLinesByFile, findings } from '../lib/privacy.mjs'

const DOMAIN = 'ricardomelog.com'
const CONTACT = ['security', DOMAIN].join('@')
const PUBLISHED = ['SECURITY.md', 'public/.well-known/security.txt']
// Any other personal-looking address: also put together, for the same reason.
const PERSONAL = ['ada', 'personal.dev'].join('@')

describe('findings', () => {
  it('lets the security contact through where it is published, in any case', () => {
    for (const file of PUBLISHED) {
      expect(findings(`Contact: mailto:${CONTACT}`, [], file)).toEqual([])
      expect(findings(`Write to ${CONTACT.toUpperCase()}.`, [], file)).toEqual([])
    }
  })

  it('refuses it in any other file, a near name, or text of no file', () => {
    for (const file of ['README.md', 'specs/016-layered-security/spec.md', 'docs/SECURITY.md', 'security.md', 'public/security.txt', 'public/.well-known/security.txt.bak', null]) {
      expect(findings(`Write to ${CONTACT}.`, [], file)).toEqual([`e-mail ${CONTACT}`])
    }
  })

  it('lets no other address of the domain through, not even in those files', () => {
    for (const address of [`ricardo@${DOMAIN}`, `security@mail.${DOMAIN}`, `x${CONTACT}`, `${CONTACT}.br`, `security.team@${DOMAIN}`]) {
      for (const file of PUBLISHED) expect(findings(`Write to ${address}`, [], file)).toEqual([`e-mail ${address}`])
    }
  })

  it('refuses the contact as a suffix of another local part', () => {
    for (const symbol of "!.#$&%'*+-/=?^_`{|}~") {
      const address = 'ada' + symbol + CONTACT
      for (const file of PUBLISHED) expect(findings(address, [], file)).toEqual(['e-mail ' + address])
    }
  })

  it('preserves Unicode checks for names and domains', () => {
    const address = ['josé', 'bücher.dev'].join('@')
    expect(findings(address, [], 'SECURITY.md')).toEqual([`e-mail ${address}`])
    expect(findings('josé@bücher.example', [])).toEqual([])
  })

  it('keeps the other allow-lists and the denylist as they were', () => {
    expect(findings("'git' + '@github.com:owner/PROJECT'", [])).toEqual([])
    expect(findings('Co-Authored-By: Claude <noreply@anthropic.com>', [], 'README.md')).toEqual([])
    expect(findings('ada@example.org, ada@shop.test, 1+ada@users.noreply.github.com', [], 'src/a.ts')).toEqual([])
    expect(findings(PERSONAL, [], 'SECURITY.md')).toEqual([`e-mail ${PERSONAL}`])
    expect(findings('Signed: Ada Secret', ['ada secret'], 'SECURITY.md')).toEqual(['private value #1 of the denylist'])
  })
})

describe('changedLinesByFile', () => {
  const patch = [
    'diff --git a/SECURITY.md b/SECURITY.md',
    'new file mode 100644',
    'index 0000000..1111111',
    '--- /dev/null',
    '+++ b/SECURITY.md',
    '@@ -0,0 +1,2 @@',
    `+Write to ${CONTACT}.`,
    '+--- a rule, not a header',
    'diff --git a/README.md b/README.md',
    'index 1111111..2222222 100644',
    '--- a/README.md',
    '+++ b/README.md',
    '@@ -1,3 +1,2 @@',
    ' context',
    `-old ${CONTACT}`,
    '--- a removed line that starts with two dashes',
    'diff --git a/notes.md b/public/.well-known/security.txt',
    'similarity index 90%',
    'rename from notes.md',
    'rename to public/.well-known/security.txt',
    '--- a/notes.md',
    '+++ b/public/.well-known/security.txt',
    '@@ -1 +1 @@',
    `-draft: ${CONTACT}`,
    `+Contact: mailto:${CONTACT}`,
    'diff --git a/gone.txt b/gone.txt',
    'deleted file mode 100644',
    '--- a/gone.txt',
    '+++ /dev/null',
    '@@ -1 +0,0 @@',
    '-bye',
    '\\ No newline at end of file',
  ].join('\n')
  const byFile = changedLinesByFile(patch)

  it('groups each changed line under its file, headers apart', () => {
    expect(byFile.get('SECURITY.md')).toEqual([`Write to ${CONTACT}.`, '--- a rule, not a header'])
    expect(byFile.get('README.md')).toEqual([`old ${CONTACT}`, '-- a removed line that starts with two dashes'])
    expect(byFile.get('gone.txt')).toEqual(['bye'])
  })

  it('gives a rename its removed lines under the old path and its added lines under the new one', () => {
    expect(byFile.get('notes.md')).toEqual([`draft: ${CONTACT}`])
    expect(byFile.get('public/.well-known/security.txt')).toEqual([`Contact: mailto:${CONTACT}`])
  })

  it('strips exactly one diff marker before checking addresses at the start of a line', () => {
    for (const file of PUBLISHED) {
      const header = ['diff --git a/' + file + ' b/' + file, '--- a/' + file, '+++ b/' + file, '@@ -1,2 +1,2 @@']
      const changes = ['-' + CONTACT, '--' + CONTACT, '+' + CONTACT, '++' + CONTACT]
      const lines = changedLinesByFile([...header, ...changes].join('\n')).get(file)
      expect(lines).toEqual([CONTACT, '-' + CONTACT, CONTACT, '+' + CONTACT])
      expect(findings((lines ?? []).join('\n'), [], file)).toEqual(['e-mail -' + CONTACT, 'e-mail +' + CONTACT])
    }
  })

  it('so the history allows the contact only where it is published', () => {
    const judged = Object.fromEntries([...byFile].map(([file, lines]) => [file, findings(lines.join('\n'), [], file)]))
    expect(judged['SECURITY.md']).toEqual([])
    expect(judged['public/.well-known/security.txt']).toEqual([])
    expect(judged['README.md']).toEqual([`e-mail ${CONTACT}`])
    expect(judged['notes.md']).toEqual([`e-mail ${CONTACT}`])
  })
})
