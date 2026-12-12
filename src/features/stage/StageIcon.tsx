import {
  BookOpen,
  Box,
  CircleCheck,
  Database,
  Factory,
  FileText,
  Gauge,
  GitBranch,
  KeyRound,
  Lightbulb,
  Mail,
  Package,
  Scale,
  Send,
  ShieldCheck,
  Split,
  TrendingUp,
  TriangleAlert,
} from 'lucide-react'
import type { ComponentType } from 'react'
import type { IconId } from '@/kernel/icons'

type IconProps = { 'aria-hidden'?: boolean; size?: number; strokeWidth?: number }

// The AGENTIC face's own glyph, the geometry PremiumCube's drawFaceGlyph
// paints on the cube (a double diamond, a cross and a core), in place of
// Lucide's Sparkles, the generic "AI" symbol (spec 023, §3.4). The icon id in
// visual.json stays `sparkles`, so no content changes.
function AgenticGlyph({ size = 18, strokeWidth = 1.5, ...rest }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" {...rest}>
      <path d="M12 1.5 22.5 12 12 22.5 1.5 12Z" opacity="0.55" />
      <path d="M12 6 18 12 12 18 6 12Z" />
      <path d="M3 12h18M12 3v18" />
      <circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none" />
    </svg>
  )
}

const ICONS: Record<IconId, ComponentType<IconProps>> = {
  sparkles: AgenticGlyph,
  box: Box,
  database: Database,
  shield: ShieldCheck,
  book: BookOpen,
  mail: Mail,
  file: FileText,
  send: Send,
  check: CircleCheck,
  package: Package,
  branch: GitBranch,
  factory: Factory,
  alert: TriangleAlert,
  trend: TrendingUp,
  key: KeyRound,
  scale: Scale,
  gauge: Gauge,
  lightbulb: Lightbulb,
  split: Split,
}

// Line icons of the stage (the kernel catalog, ICON_IDS), drawn in the current colour.
export function StageIcon({ id, size = 18 }: { id: IconId; size?: number }) {
  const Icon = ICONS[id]
  return <Icon aria-hidden size={size} strokeWidth={1.5} />
}

// Brand marks Lucide no longer ships (paths from Simple Icons, CC0).
export function GithubMark({ size = 17 }: { size?: number }) {
  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 .3a12 12 0 0 0-3.8 23.4c.6.1.8-.3.8-.6v-2c-3.3.7-4-1.6-4-1.6-.6-1.4-1.4-1.8-1.4-1.8-1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1 1.8 2.8 1.3 3.5 1 .1-.8.4-1.3.8-1.6-2.7-.3-5.5-1.3-5.5-5.9 0-1.3.5-2.4 1.2-3.2-.1-.3-.5-1.5.1-3.2 0 0 1-.3 3.3 1.2a11.5 11.5 0 0 1 6 0C17.3 4.6 18.3 5 18.3 5c.6 1.7.2 2.9.1 3.2.8.8 1.2 1.9 1.2 3.2 0 4.6-2.8 5.6-5.5 5.9.4.4.8 1.1.8 2.2v3.3c0 .3.2.7.8.6A12 12 0 0 0 12 .3" />
    </svg>
  )
}

export function LinkedinMark({ size = 16 }: { size?: number }) {
  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
      <path d="M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.13 1.45-2.13 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28ZM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13ZM7.12 20.45H3.56V9h3.56v11.45ZM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0Z" />
    </svg>
  )
}
