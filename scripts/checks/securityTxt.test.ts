// @vitest-environment node
// The site's security.txt (spec 016, P-4; RFC 9116): the fields the RFC
// requires, each as often as it allows, the same e-mail contact SECURITY.md
// gives, and an Expires still ahead. The test reads the clock on purpose: it
// fails once fewer than 14 days are left (and warns from 45), so the file is
// renewed by a one-line commit instead of being found expired on the live
// site. A push in those two weeks renews it in the same commit.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const FILE = 'public/.well-known/security.txt'
const text = readFileSync(FILE, 'utf8')
const lines = text.split(/\r?\n/)
const fieldLines = lines.filter((line) => line !== '' && !line.startsWith('#'))
const values = (name: string) =>
  fieldLines.filter((line) => line.toLowerCase().startsWith(`${name.toLowerCase()}:`)).map((line) => line.slice(name.length + 1).trim())
const DAY = 86_400_000

describe('security.txt', () => {
  it('is ASCII text, each line a comment or one "Field: value"', () => {
    expect(text).toMatch(/^[\t\n\r\x20-\x7e]*$/)
    for (const line of fieldLines) expect(line).toMatch(/^[A-Za-z][A-Za-z-]*: \S/)
  })

  it('names at least one contact, each a mailto or https URI', () => {
    const contacts = values('Contact')
    expect(contacts.length).toBeGreaterThan(0)
    for (const contact of contacts) expect(contact).toMatch(/^(mailto:[^\s@]+@[^\s@]+\.[a-z]{2,}|https:\/\/\S+)$/i)
  })

  it('gives the same e-mail contact as SECURITY.md', () => {
    const mail = values('Contact').find((contact) => contact.startsWith('mailto:'))?.slice('mailto:'.length)
    expect(mail).toBeTruthy()
    expect(readFileSync('SECURITY.md', 'utf8')).toContain(mail)
  })

  it('expires once, in UTC, at most a year ahead and not within 14 days', () => {
    const expires = values('Expires')
    expect(expires).toHaveLength(1)
    expect(expires[0]).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d{1,3})?Z$/)
    const left = Date.parse(expires[0]) - Date.now()
    if (left < 45 * DAY) console.warn(`::warning::${FILE} expires in ${Math.floor(left / DAY)} days: renew Expires (spec 016, P-4)`)
    expect(left, `${FILE} expires within 14 days: set Expires up to a year ahead`).toBeGreaterThan(14 * DAY)
    expect(left).toBeLessThanOrEqual(366 * DAY)
  })

  it('states its language once and is canonical at its own address, pointing to the policy', () => {
    expect(values('Preferred-Languages')).toEqual(['en, es'])
    expect(values('Canonical')).toEqual(['https://ricardomelog.com/.well-known/security.txt'])
    expect(values('Policy')).toEqual(['https://github.com/RicardoMeloG/obsidian-cube/blob/main/SECURITY.md'])
  })
})
