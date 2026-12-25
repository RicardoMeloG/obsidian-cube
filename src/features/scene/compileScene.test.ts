// @vitest-environment node
import { afterEach, expect, it, vi } from 'vitest'
import { Camera, Group, MeshBasicMaterial, Scene } from 'three'
import type { WebGLRenderer } from 'three'
import { compileScene } from './compileScene'

afterEach(() => vi.useRealTimers())

function setup(parallel = true) {
  vi.useFakeTimers()
  const world = new MeshBasicMaterial()
  const cube = new MeshBasicMaterial()
  const shader = { isReady: vi.fn(() => false) }
  const properties = new Map([[world, shader], [cube, shader]])
  const flush = vi.fn()
  const gl = {
    getContext: () => ({ flush }),
    compile: vi.fn(() => new Set([world, cube])),
    extensions: { has: () => parallel },
    properties: { get: (material: MeshBasicMaterial) => ({ currentProgram: properties.get(material) }) },
  }
  const group = new Group()
  const camera = new Camera()
  const scene = new Scene()
  const ready = vi.fn()
  const cancel = compileScene(gl as unknown as WebGLRenderer, group, camera, scene, ready)
  expect(gl.compile).toHaveBeenCalledWith(group, camera, scene)
  return { flush, world, cube, shader, properties, ready, cancel }
}

it('drops a disposed world while the cube still waits for its live program', () => {
  const { world, cube, shader, properties, ready } = setup()
  properties.delete(world)
  vi.advanceTimersByTime(10)
  expect(ready).not.toHaveBeenCalled()
  expect(shader.isReady).toHaveBeenCalledTimes(3)
  properties.set(cube, { isReady: vi.fn(() => true) })
  vi.advanceTimersByTime(50)
  expect(ready).toHaveBeenCalledTimes(1)
  expect(vi.getTimerCount()).toBe(0)
})

it.each([true, false])('cancels a departing face before another poll (parallel: %s)', (parallel) => {
  const { shader, ready, cancel } = setup(parallel)
  cancel()
  vi.advanceTimersByTime(100)
  expect(shader.isReady).toHaveBeenCalledTimes(parallel ? 2 : 0)
  expect(ready).not.toHaveBeenCalled()
  expect(vi.getTimerCount()).toBe(0)
})

it('settles when everything was disposed before the fallback timer fired', () => {
  const { properties, ready } = setup(false)
  properties.clear()
  vi.advanceTimersByTime(10)
  expect(ready).toHaveBeenCalledTimes(1)
})

it.each([true, false])('submits a parallel batch once before polling (parallel: %s)', (parallel) => {
  const { flush, shader, cancel } = setup(parallel)
  vi.advanceTimersByTime(50)
  expect(flush).toHaveBeenCalledTimes(parallel ? 1 : 0)
  if (parallel) expect(flush).toHaveBeenCalledBefore(shader.isReady)
  cancel()
})
