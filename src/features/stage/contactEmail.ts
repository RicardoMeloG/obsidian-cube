import { safeHref } from '@/kernel/links'
import type { ResolvedFace } from '@/kernel/visualContent'

// The fast way to write to the owner (2026-12-04): the first e-mail channel of
// the CONTACT face, when its link is an allowed `mailto:`. The address itself
// is the owner's content (typed in the admin), never a literal in the code.
export function emailChannelHref(sections: readonly ResolvedFace[]): string | undefined {
  const contact = sections.find((section) => section.id === 'contact')
  if (contact?.composition.template !== 'channels') return undefined
  for (const channel of contact.composition.channels) {
    if (channel.kind !== 'email') continue
    const href = safeHref(channel.href)
    if (href && /^mailto:/i.test(href)) return href
  }
  return undefined
}

/**
 * The one bare address of a `mailto:` link (no scheme, query or fragment,
 * decoded), or undefined when it is not exactly one plain address: then there
 * is nothing safe to copy and the copy button is not offered.
 */
export function mailtoAddress(href: string): string | undefined {
  const raw = href.replace(/^mailto:/i, '').split(/[?#]/)[0]
  let address: string
  try {
    address = decodeURIComponent(raw)
  } catch {
    return undefined
  }
  return /^[^\s@,]+@[^\s@,]+$/.test(address) ? address : undefined
}
