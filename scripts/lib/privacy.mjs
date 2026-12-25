// What check:privacy refuses (spec 010, H-08a; spec 002), as pure functions a
// test can prove (spec 016, D-7). scripts/check-privacy.mjs does the git reads.

// Any letter or digit, not only ASCII: an address with an accent in its name
// or domain (josé@…, …@bücher.de) is still an address (dt-39).
// Match the whole dot-atom, so a role address cannot pass as the suffix of another address.
// A single quote immediately before @ starts a string such as '@host', not a mailbox.
export const EMAIL = /(?!'@)[\p{L}\p{N}._%+!#$&'*/=?^`{|}~-]+@[\p{L}\p{N}.-]+\.\p{L}{2,}/gu
// Domains reserved for examples and tests (RFC 2606): example.com, .org and
// .net with their subdomains, and anything under .test, .example, .invalid or
// .localhost. Then GitHub's noreply addresses (a user's, and GitHub's own for
// web merges) and Claude's co-author. A subdomain takes the same letters and
// digits as the pattern above.
export const ALLOWED_EMAIL = [
  /@([\p{L}\p{N}-]+\.)*example\.(com|org|net)$/iu,
  /@([\p{L}\p{N}-]+\.)+(test|example|invalid|localhost)$/iu,
  /@users\.noreply\.github\.com$/i,
  /^noreply@github\.com$/i,
  /^noreply@anthropic\.com$/i,
]
// The site's security contact: a role address created to be published, and
// written where it is published, nowhere else (spec 016, D-4 and D-7). The
// exact address, never its domain: any other address of the domain is still
// a finding in every file.
const SECURITY_CONTACT = /^security@ricardomelog\.com$/i
export const ALLOWED_IN_FILE = new Map([
  ['SECURITY.md', [SECURITY_CONTACT]],
  ['public/.well-known/security.txt', [SECURITY_CONTACT]],
])

/** The e-mails outside the allow-lists, and the private values found. A
 *  private value is reported by its position only, so the log does not repeat
 *  it. `file` is the path git gives (forward slashes), or null for text that
 *  belongs to no file (authors, messages).
 *  @param {string} text
 *  @param {string[]} values
 *  @param {string | null} [file]
 *  @returns {string[]} */
export function findings(text, values, file = null) {
  const allowed = [...ALLOWED_EMAIL, ...(ALLOWED_IN_FILE.get(file) ?? [])]
  const found = []
  for (const email of text.match(EMAIL) ?? []) {
    if (!allowed.some((pattern) => pattern.test(email))) found.push(`e-mail ${email}`)
  }
  const lower = text.toLowerCase()
  values.forEach((value, index) => {
    if (lower.includes(value.toLowerCase())) found.push(`private value #${index + 1} of the denylist`)
  })
  return found
}

/** The lines a unified diff (with the a/ and b/ prefixes) adds or removes,
 *  without the diff marker. A removed line belongs to the old path, an
 *  added line to the new one (they differ in a rename). A file's header is
 *  only read before its first hunk, so a content line that starts with
 *  "--- " or "+++ " is still content.
 *  @param {string} patch
 *  @returns {Map<string, string[]>} */
export function changedLinesByFile(patch) {
  /** @type {Map<string, string[]>} */
  const byFile = new Map()
  /** @param {string | null} file @param {string} line */
  const add = (file, line) => {
    const key = file ?? ''
    if (!byFile.has(key)) byFile.set(key, [])
    byFile.get(key).push(line.slice(1))
  }
  let oldFile = null
  let newFile = null
  let inHeader = false
  for (const line of patch.split('\n')) {
    if (line.startsWith('diff --git ')) {
      oldFile = newFile = null
      inHeader = true
    } else if (inHeader && line.startsWith('--- ')) {
      oldFile = line === '--- /dev/null' ? null : line.replace(/^--- a\//, '')
    } else if (inHeader && line.startsWith('+++ ')) {
      newFile = line === '+++ /dev/null' ? null : line.replace(/^\+\+\+ b\//, '')
    } else if (line.startsWith('@@')) {
      inHeader = false
    } else if (!inHeader && line.startsWith('-')) {
      add(oldFile ?? newFile, line)
    } else if (!inHeader && line.startsWith('+')) {
      add(newFile ?? oldFile, line)
    }
  }
  return byFile
}
