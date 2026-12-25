import type { Camera, Object3D, Scene, WebGLRenderer } from 'three'

// Three r184 compileAsync polls currentProgram after disposal, even when the
// caller has abandoned the promise. Keep its parallel compilation and cadence,
// but own the timer. A scene can outlive a world removed during the same poll.
export function compileScene(
  gl: WebGLRenderer, root: Object3D, camera: Camera, scene: Scene | undefined, ready: () => void,
) {
  const pending = gl.compile(root, camera, scene)
  let timer: ReturnType<typeof setTimeout>
  function check() {
    for (const material of pending) {
      // Look up the live program each time: Three may replace it or drop
      // the entire property bag when the material is disposed.
      const { currentProgram } = gl.properties.get(material) as { currentProgram?: { isReady(): boolean } }
      if (!currentProgram || currentProgram.isReady()) pending.delete(material)
    }
    if (pending.size) timer = setTimeout(check, 10)
    else ready()
  }
  if (gl.extensions.has('KHR_parallel_shader_compile')) {
    // Before the first frame the render loop is stopped. Submit the whole
    // batch once, without waiting for the GPU or flushing on every poll.
    if (pending.size) gl.getContext().flush()
    check()
  } else timer = setTimeout(check, 10)
  return () => clearTimeout(timer)
}
