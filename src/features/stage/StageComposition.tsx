import type { ResolvedFace } from '@/kernel/visualContent'
import type { InterfaceCopy } from '@/features/content/copy'
import { Case } from './templates/Case'
import { Catalog } from './templates/Catalog'
import { Channels } from './templates/Channels'
import { Ledger } from './templates/Ledger'
import { Reading } from './templates/Reading'
import { Showcase } from './templates/Showcase'

type StageCompositionProps = {
  face: ResolvedFace
  counter: string
  onOpenDetail: (trigger?: HTMLElement) => void
  copy?: InterfaceCopy
}

// The face's composition: the template its content chose (spec 011, AD-01).
export function StageComposition({ face, counter, onOpenDetail, copy }: StageCompositionProps) {
  const { composition } = face
  const shared = { face, counter, onOpenDetail, copy }
  switch (composition.template) {
    case 'showcase':
      return <Showcase {...shared} composition={composition} />
    case 'catalog':
      return <Catalog {...shared} composition={composition} />
    case 'case':
      return <Case {...shared} composition={composition} />
    case 'ledger':
      return <Ledger {...shared} composition={composition} />
    case 'reading':
      return <Reading {...shared} composition={composition} />
    case 'channels':
      return <Channels {...shared} composition={composition} />
  }
}
