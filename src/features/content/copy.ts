import type { SiteLocale } from '@/kernel/siteContent'

// Interface strings that are not owner content (ADR 006, AD-07): labels for
// assistive technology, the rotate hint, the dialog's close button. Owner
// content lives in the content documents; nothing here is editable from the
// admin. Components never compare locales themselves (lint rule).
export type InterfaceCopy = {
  experienceLabel: string
  languageLabel: string
  faceStripLabel: string
  close: string
  hintPointer: string
  hintTouch: string
  // The stage (spec 011): the button that brings the cube forward, its
  // way back and the hint while exploring, and the top bar's way to CONTACT.
  explore: string
  exploreBack: string
  exploreHint: string
  // The bubble that invites the first click on the cube, once per visitor.
  nudge: string
  contemplate: string
  artBack: string
  artLabel: string
  artWorlds: string
  contactLink: string
  githubLink: string
  linkedinLink: string
  // The copy button beside CONTACT's e-mail channel (2026-12-04).
  copyAddress: string
  copyAddressLabel: string
  copied: string
  copyFailed: string
}

const COPY: Record<SiteLocale, InterfaceCopy> = {
  en: {
    experienceLabel: 'Portfolio',
    languageLabel: 'Language',
    faceStripLabel: 'Cube faces',
    close: 'Close',
    hintPointer: 'Drag to rotate',
    hintTouch: 'Swipe to rotate',
    explore: 'Explore the cube',
    exploreBack: 'Show the content',
    exploreHint: 'Drag to rotate · click a face to open it · Esc to show the content',
    nudge: 'Click me!',
    contemplate: 'Contemplate',
    artBack: 'Back',
    artLabel: 'Art mode: the background alone',
    artWorlds: 'Backgrounds',
    contactLink: 'Email',
    githubLink: 'GitHub',
    linkedinLink: 'LinkedIn',
    copyAddress: 'Copy',
    copyAddressLabel: 'Copy the email address',
    copied: 'Copied',
    copyFailed: 'Could not copy',
  },
  es: {
    experienceLabel: 'Portafolio',
    languageLabel: 'Idioma',
    faceStripLabel: 'Caras del cubo',
    close: 'Cerrar',
    hintPointer: 'Arrastra para girar',
    hintTouch: 'Desliza para girar',
    explore: 'Explorar el cubo',
    exploreBack: 'Ver el contenido',
    exploreHint: 'Arrastra para girar · haz clic en una cara para abrirla · Esc para ver el contenido',
    nudge: '¡Haz clic!',
    contemplate: 'Contemplar',
    artBack: 'Volver',
    artLabel: 'Modo arte: el fondo a solas',
    artWorlds: 'Fondos',
    contactLink: 'Correo',
    githubLink: 'GitHub',
    linkedinLink: 'LinkedIn',
    copyAddress: 'Copiar',
    copyAddressLabel: 'Copiar la dirección de correo',
    copied: 'Copiado',
    copyFailed: 'No se pudo copiar',
  },
}

export function interfaceCopy(locale: SiteLocale): InterfaceCopy {
  return COPY[locale]
}
