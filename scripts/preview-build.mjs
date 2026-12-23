import { preview } from 'vite'

// Keep each check independent of an open desktop preview. Await the actual
// listener so a port collision fails instead of testing someone else's build.
export function previewBuild(port, outDir = 'dist') {
  return preview({
    build: { outDir },
    preview: { host: '127.0.0.1', port, strictPort: true, open: false },
    logLevel: 'warn',
  })
}
