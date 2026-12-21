import { Expand, Rotate3d, X } from 'lucide-react'
import { safeHref } from '@/kernel/links'
import type { SiteContent, SiteLocale } from '@/kernel/siteContent'
import type { InterfaceCopy } from '@/features/content/copy'
import { SegmentedControl } from '@/ui/SegmentedControl'
import { GithubMark, LinkedinMark, StageIcon } from './StageIcon'

type StageTopProps = {
  identity: SiteContent['identity']
  copy: InterfaceCopy
  locale: SiteLocale
  pendingLocale?: SiteLocale
  localeOptions: readonly { value: SiteLocale; label: string }[]
  onLocaleChange: (locale: SiteLocale) => void
  explore: boolean
  onExplore: (explore: boolean) => void
  // Opens the art mode (spec 017): the face's world alone.
  onContemplate?: () => void
  onContact: () => void
  // CONTACT's e-mail channel, when it has one: «Correo» then opens the
  // visitor's mail app in one click instead of going to the face.
  contactHref?: string
}

// The stage's top bar: the name first, the button that brings the cube
// forward, and the ways to reach the owner (CONTACT and the profiles in
// `identity.links`, spec 011, AD-02).
export function StageTop({ identity, copy, locale, pendingLocale, localeOptions, onLocaleChange, explore, onExplore, onContemplate, onContact, contactHref }: StageTopProps) {
  // Profiles that are not plain https links are left out (dp-06).
  const links = { github: safeHref(identity.links?.github), linkedin: safeHref(identity.links?.linkedin) }
  return (
    <header className="stage-top">
      <div className="stage-identity">
        <h1>{identity.displayName}</h1>
        <p className="stage-identity__role">{identity.role}</p>
        {identity.keywords && <p className="stage-identity__keywords">{identity.keywords}</p>}
      </div>

      <div className="stage-modes">
        <button className="stage-explore focus-ring" type="button" aria-pressed={explore} onClick={() => onExplore(!explore)}>
          {explore ? <X aria-hidden size={16} strokeWidth={1.5} /> : <Rotate3d aria-hidden size={16} strokeWidth={1.5} />}
          <span>{explore ? copy.exploreBack : copy.explore}</span>
        </button>
        <button className="stage-explore focus-ring" type="button" disabled={!onContemplate} onClick={onContemplate}>
          <Expand aria-hidden size={16} strokeWidth={1.5} />
          <span>{copy.contemplate}</span>
        </button>
      </div>

      <div className="stage-actions">
        {contactHref ? (
          <a className="stage-link focus-ring" href={contactHref}>
            <StageIcon id="mail" size={16} />
            <span>{copy.contactLink}</span>
          </a>
        ) : (
          <button className="stage-link focus-ring" type="button" onClick={onContact}>
            <StageIcon id="mail" size={16} />
            <span>{copy.contactLink}</span>
          </button>
        )}
        {links.github && (
          <a className="stage-link focus-ring" href={links.github} target="_blank" rel="noreferrer">
            <GithubMark />
            <span>{copy.githubLink}</span>
          </a>
        )}
        {links.linkedin && (
          <a className="stage-link focus-ring" href={links.linkedin} target="_blank" rel="noreferrer">
            <LinkedinMark />
            <span>{copy.linkedinLink}</span>
          </a>
        )}
        <SegmentedControl className="stage-locale" label={copy.languageLabel} options={localeOptions} value={locale} pending={pendingLocale} onChange={onLocaleChange} />
      </div>
    </header>
  )
}
