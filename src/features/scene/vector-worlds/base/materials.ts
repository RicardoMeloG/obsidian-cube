import { AdditiveBlending, Color, LineBasicMaterial, ShaderMaterial } from 'three'
import type { Texture } from 'three'
import { VECTOR_WORLD_THEME, type VectorWorldTheme } from './theme'
import {
  GLOW_FRAGMENT,
  GLOW_VERTEX,
  POINTS_FRAGMENT_CREST,
  POINTS_FRAGMENT_DEPTH,
  POINTS_VERTEX_CREST_Z,
  POINTS_VERTEX_HEIGHT_Y,
  pointsVertexCrestDisplaced,
} from './shaders'
import type { PlexusGpuDisplacement } from './plexusGpu'

function readPixelRatio() {
  if (typeof window === 'undefined') return 1
  return Math.min(window.devicePixelRatio ?? 1, 2)
}

type CrestPointMaterialOptions = {
  theme?: VectorWorldTheme
  dotTexture: Texture | null
  color?: string
  pointSizeFactor?: number
  alphaBase?: number
  alphaCrest?: number
  depthNear?: number
  depthFar?: number
  crestLow?: number
  crestHigh?: number
  // Displaced on the GPU (plexusGpu.ts); the geometry then holds the flat grid.
  displacement?: PlexusGpuDisplacement
}

export function createCrestPointMaterial({
  dotTexture,
  theme = VECTOR_WORLD_THEME,
  color = theme.particleColor,
  pointSizeFactor = theme.pointSizeFactor,
  alphaBase = theme.pointAlphaBase,
  alphaCrest = theme.pointAlphaCrest,
  depthNear = theme.depthFadeNear,
  depthFar = theme.depthFadeFar,
  crestLow = theme.crestBoostLow,
  crestHigh = theme.crestBoostHigh,
  displacement,
}: CrestPointMaterialOptions) {
  return new ShaderMaterial({
    vertexShader: displacement ? pointsVertexCrestDisplaced(displacement.glsl) : POINTS_VERTEX_CREST_Z,
    fragmentShader: POINTS_FRAGMENT_CREST,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: {
      uColor: { value: new Color(color) },
      uMap: { value: dotTexture },
      uPixelRatio: { value: readPixelRatio() },
      uPointSizeFactor: { value: pointSizeFactor },
      uAlphaBase: { value: alphaBase },
      uAlphaCrest: { value: alphaCrest },
      uDepthNear: { value: depthNear },
      uDepthFar: { value: depthFar },
      uCrestLow: { value: crestLow },
      uCrestHigh: { value: crestHigh },
      // Shared objects: the field's per-frame update reaches every material.
      ...displacement?.uniforms,
    },
  })
}

type DepthPointMaterialOptions = {
  theme?: VectorWorldTheme
  dotTexture: Texture | null
  color?: string
  pointSizeFactor?: number
  alphaBase?: number
  alphaCrest?: number
  depthNear?: number
  depthFar?: number
}

export function createDepthPointMaterial({
  dotTexture,
  theme = VECTOR_WORLD_THEME,
  color = theme.particleColor,
  pointSizeFactor = theme.pointSizeFactor * 1.08,
  alphaBase = theme.pointAlphaBase,
  alphaCrest = theme.pointAlphaCrest * 0.9,
  depthNear = theme.depthFadeNear,
  depthFar = theme.depthFadeFar + 8,
}: DepthPointMaterialOptions) {
  return new ShaderMaterial({
    vertexShader: POINTS_VERTEX_HEIGHT_Y,
    fragmentShader: POINTS_FRAGMENT_DEPTH,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: {
      uColor: { value: new Color(color) },
      uMap: { value: dotTexture },
      uPixelRatio: { value: readPixelRatio() },
      uPointSizeFactor: { value: pointSizeFactor },
      uAlphaBase: { value: alphaBase },
      uAlphaCrest: { value: alphaCrest },
      uDepthNear: { value: depthNear },
      uDepthFar: { value: depthFar },
    },
  })
}

type GlowMaterialOptions = {
  theme?: VectorWorldTheme
  glowTexture: Texture | null
  color?: string
  pointSizeFactor?: number
  depthNear?: number
  depthFar?: number
}

export function createGlowMaterial({
  glowTexture,
  theme = VECTOR_WORLD_THEME,
  color = theme.lampGlowColor,
  pointSizeFactor = theme.pointSizeFactor * 5.6,
  depthNear = theme.depthFadeNear,
  depthFar = theme.depthFadeFar + 8,
}: GlowMaterialOptions) {
  return new ShaderMaterial({
    vertexShader: GLOW_VERTEX,
    fragmentShader: GLOW_FRAGMENT,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: {
      uColor: { value: new Color(color) },
      uMap: { value: glowTexture },
      uPixelRatio: { value: readPixelRatio() },
      uPointSizeFactor: { value: pointSizeFactor },
      uDepthNear: { value: depthNear },
      uDepthFar: { value: depthFar },
    },
  })
}

type LineMaterialOptions = {
  fog?: boolean
  depthTest?: boolean
  depthWrite?: boolean
}

export function createVectorLineMaterial({
  fog = true,
  depthTest = true,
  depthWrite = false,
}: LineMaterialOptions = {}) {
  return new LineBasicMaterial({
    vertexColors: true,
    transparent: true,
    depthTest,
    depthWrite,
    fog,
    blending: AdditiveBlending,
  })
}
