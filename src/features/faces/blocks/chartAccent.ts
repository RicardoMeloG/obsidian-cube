import { contrastRatio, MARK_CONTRAST } from '@/kernel/contrast'

// Read the actual theme, including the light end of the dialog surface. Only
// the marks take this colour; labels always use the ink tokens (spec 025).
export function chartAccent(accent: string): string {
  if (typeof document === 'undefined') return 'var(--color-violet-300)'
  const theme = getComputedStyle(document.documentElement)
  const surface = theme.getPropertyValue('--color-night-800')
  const fallback = theme.getPropertyValue('--color-violet-300').trim() || 'var(--color-violet-300)'
  return (contrastRatio(accent, surface) ?? 0) >= MARK_CONTRAST ? accent : fallback
}
