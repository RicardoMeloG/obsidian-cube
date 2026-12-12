import type { ReactNode } from 'react'
import { ArrowUpRight, Globe } from 'lucide-react'
import type { ChannelKind } from '@/kernel/compositions'
import { safeHref } from '@/kernel/links'
import { FaceActions, Heading } from '../blocks'
import { rise } from '../motion'
import type { TemplateProps } from '../blocks'
import { GithubMark, LinkedinMark, StageIcon } from '../StageIcon'
import { mailtoAddress } from '../contactEmail'
import { CopyAddress } from './CopyAddress'
import './channels.css'

const CHANNEL_ICONS: Record<ChannelKind, ReactNode> = {
  email: <StageIcon id="mail" size={20} />,
  github: <GithubMark size={19} />,
  linkedin: <LinkedinMark size={18} />,
  web: <Globe aria-hidden size={19} strokeWidth={1.6} />,
}

// channels — the ways to reach the owner as large rows. The CV request form
// arrives with the security stage (spec 011, E-7).
export function Channels({ composition, face, counter, onOpenDetail, copy }: TemplateProps<'channels'>) {
  return (
    <div className="ch-left" style={rise(0)}>
      <Heading face={face} counter={counter} />
      {composition.availability && (
        <p className="ch-availability">
          <span aria-hidden />
          {composition.availability}
        </p>
      )}
      <ul className="ch-channels">
        {/* A channel is its link: one whose target is not allowed is left out (dp-06). */}
        {composition.channels.flatMap((channel, index) => {
          const href = safeHref(channel.href)
          return href ? [{ channel, href, index }] : []
        }).map(({ channel, href, index }) => {
          // An e-mail row also offers to copy the address (2026-12-04).
          // Only one plain address is copied; anything else keeps the link alone.
          const address = copy && channel.kind === 'email' ? mailtoAddress(href) : undefined
          return (
          <li key={index} className={address ? 'ch-channel--copy' : undefined}>
            <a className="focus-ring" href={href} target={/^https:/i.test(href) ? '_blank' : undefined} rel="noreferrer">
              <span className="st-tile">{CHANNEL_ICONS[channel.kind]}</span>
              <span>
                <strong>{channel.label}</strong>
                <small>{channel.text}</small>
              </span>
              <ArrowUpRight aria-hidden size={16} strokeWidth={1.5} />
            </a>
            {address && copy && (
              <CopyAddress
                address={address}
                labels={{ copy: copy.copyAddress, copyLabel: copy.copyAddressLabel, copied: copy.copied, failed: copy.copyFailed }}
              />
            )}
          </li>
          )
        })}
      </ul>
      <FaceActions face={face} onOpenDetail={onOpenDetail} />
    </div>
  )
}
