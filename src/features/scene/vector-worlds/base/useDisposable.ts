import { useEffect } from 'react'

// R3F does not dispose objects passed as props (geometry={…}, material={…},
// a texture in a uniform): a world frees each one when it is replaced (a new
// colour, spec 023 §3.7; a new field size) or when the world unmounts.
// three.js uploads an object again if it is ever drawn after a dispose, so a
// late free costs a re-upload, never a broken frame.
export function useDisposable(resource: { dispose(): void } | null | undefined) {
  useEffect(() => () => resource?.dispose(), [resource])
}
