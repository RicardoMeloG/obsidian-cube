import { useMemo } from 'react'
import type { ComponentProps } from 'react'
import type { ResolvedFace } from '@/kernel/visualContent'
import { ArtModeLayer } from './ArtModeLayer'
import type { ArtWorld } from './ArtModeLayer'

type Props = Omit<ComponentProps<typeof ArtModeLayer>, 'worlds'> & { sections: ResolvedFace[] }

export function ArtWorlds({ sections, ...props }: Props) {
  const artWorlds = useMemo(
    () => sections.flatMap((section): ArtWorld[] => (section.worldId ? [{ face: section.id, worldId: section.worldId, accent: section.accent }] : [])),
    [sections],
  )
  return <ArtModeLayer {...props} worlds={artWorlds} />
}
