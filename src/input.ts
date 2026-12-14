import type { camera } from './state.ts'

export function gestures(
  canvas: HTMLCanvasElement,
  orbit: ReturnType<typeof camera>,
  changed: () => void,
  signal: AbortSignal,
) {
  const fingers = new Map<number, PointerEvent>()
  const distance = () => {
    const [a, b] = fingers.values()
    return b ? Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) : 0
  }
  canvas.addEventListener(
    'pointerdown',
    (e) => {
      if (e.button !== 0 || fingers.size >= 2) return
      canvas.classList.add('pointing')
      canvas.focus({ preventScroll: true })
      canvas.setPointerCapture(e.pointerId)
      fingers.set(e.pointerId, e)
      orbit.stop()
      changed()
    },
    { signal },
  )
  canvas.addEventListener('keydown', () => canvas.classList.remove('pointing'), { signal })
  canvas.addEventListener('blur', () => canvas.classList.remove('pointing'), { signal })
  canvas.addEventListener(
    'pointermove',
    (e) => {
      const prev = fingers.get(e.pointerId)
      if (!prev) return
      const before = distance()
      fingers.set(e.pointerId, e)
      const after = distance()
      const pinch = fingers.size === 2
      const k = 2.5 / Math.max(480, Math.min(canvas.clientWidth, canvas.clientHeight))
      if (pinch) {
        orbit.manual(0, 0, before > 4 && after > 4 ? before / after : 1)
      } else {
        orbit.manual(
          (prev.clientX - e.clientX) * k,
          (e.clientY - prev.clientY) * k * 0.65,
          1,
          Math.max(0.008, (e.timeStamp - prev.timeStamp) / 1000),
        )
      }
      changed()
    },
    { signal },
  )
  function release(e: PointerEvent) {
    const prev = fingers.get(e.pointerId)
    if (!prev) return
    fingers.delete(e.pointerId)
    if (e.timeStamp - prev.timeStamp > 65 || e.type !== 'pointerup') orbit.stop()
    changed()
  }
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
    canvas.addEventListener(name, release, { signal })
  }
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      const unit = e.deltaMode === 0 ? (e.ctrlKey ? 0.008 : 0.001) : 0.034
      orbit.manual(0, 0, Math.exp(Math.max(-0.32, Math.min(0.32, e.deltaY * unit))))
      changed()
    },
    { signal, passive: false },
  )
  return () => fingers.size > 0
}
