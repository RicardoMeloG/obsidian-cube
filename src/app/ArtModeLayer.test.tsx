import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, expect, it, vi } from 'vitest'
import { interfaceCopy } from '@/features/content/copy'
import { ArtModeLayer } from './ArtModeLayer'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  vi.useRealTimers()
  document.body.replaceChildren()
})

it('returns to the stage when no world becomes ready', () => {
  vi.useFakeTimers()
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  const host = document.body.appendChild(document.createElement('div'))
  const root = createRoot(host)
  const onExit = vi.fn()
  const view = (active: boolean) => <ArtModeLayer active={active} worlds={[]} face="systems" fullName="Test" copy={interfaceCopy('en')} onExit={onExit} />
  act(() => root.render(view(false)))
  act(() => root.render(view(true)))
  act(() => vi.advanceTimersByTime(10000))
  act(() => vi.advanceTimersByTime(550))
  expect(onExit).toHaveBeenCalledWith('systems')
  act(() => root.unmount())
})

vi.mock('@/features/scene/ArtModeCanvas', async () => {
  const { useEffect } = await import('react')
  return {
    ArtModeCanvas({ onReady }: { onReady: () => void }) {
      useEffect(onReady, [onReady])
      return null
    },
  }
})

it('cycles keyboard focus in both directions and restores the trigger on exit', async () => {
  vi.useFakeTimers()
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue({ length: 1 } as DOMRectList)
  const trigger = document.body.appendChild(document.createElement('button'))
  trigger.focus()
  const host = document.body.appendChild(document.createElement('div'))
  const root = createRoot(host)
  const worlds = (['systems', 'agentic'] as const).map((face) => ({ face, worldId: face, accent: 'blue' }))
  const view = (active: boolean) => <ArtModeLayer active={active} worlds={worlds} face="systems" fullName="Test" copy={interfaceCopy('en')} onExit={() => {}} />
  act(() => root.render(view(false)))
  await act(async () => {
    root.render(view(true))
  })
  await act(async () => vi.dynamicImportSettled())
  act(() => vi.advanceTimersByTime(550))
  expect(document.activeElement).toBe(host.querySelector('[role="dialog"]'))
  const tab = (shiftKey: boolean) => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', shiftKey, cancelable: true }))
  expect(tab(true)).toBe(false)
  expect(document.activeElement).toBe(host.querySelector('nav button:last-child'))
  expect(tab(false)).toBe(false)
  expect(document.activeElement).toBe(host.querySelector('.art-mode__back'))
  act(() => root.render(view(false)))
  act(() => vi.advanceTimersByTime(550))
  expect(document.activeElement).toBe(trigger)
  act(() => root.unmount())
})
