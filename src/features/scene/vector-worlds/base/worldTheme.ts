import { createContext, useContext } from 'react'
import { VECTOR_WORLD_THEME } from './theme'

// Scoped to a world subtree: canvases and outgoing worlds never share mutable
// palette state. The palette is available on the very first render.
export const WorldThemeContext = createContext(VECTOR_WORLD_THEME)
export const useWorldTheme = () => useContext(WorldThemeContext)
