import { makeRenderer } from './renderer.ts'
import { camera, initial, timeline, AdaptiveQuality, renderSize } from './state.ts'
import { tourDuration } from './presets.ts'
import { gestures } from './input.ts'
import { byId, interfaceFor } from './ui.ts'

const canvas = byId<HTMLCanvasElement>('sky')
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const mobile = matchMedia('(pointer: coarse)')
const query = new URLSearchParams(location.search)
const controller = new AbortController()
const { signal } = controller
let graphics: ReturnType<typeof makeRenderer> | undefined
let request = 0

function shutdown() {
  controller.abort()
  cancelAnimationFrame(request)
  graphics?.dispose()
  graphics = undefined
}

function fallback(reason: unknown) {
  shutdown()
  document.querySelector<HTMLDialogElement>('dialog[open]')?.close()
  for (const id of ['ui', 'restore', 'sky', 'message']) byId(id).hidden = true
  byId('fallback').hidden = false
  byId('reason').textContent =
    reason instanceof Error ? reason.message : 'Interactive graphics are unavailable.'
  byId('retry').onclick = () => location.reload()
}

function start() {
  const state = initial(reduced.matches)
  const orbit = camera(state, () => reduced.matches)
  let auto = new AdaptiveQuality(mobile.matches)
  const profile = () => (state.quality === 'Auto' ? auto.current : state.quality)
  const dimensions = (large: boolean) => {
    const { clientWidth: w, clientHeight: h } = canvas
    if (!large) return renderSize(w, h, devicePixelRatio, profile())
    const factor = Math.min(4096 / Math.max(w, h), Math.sqrt(8_300_000 / (w * h)))
    return [Math.max(1, Math.round(w * factor)), Math.max(1, Math.round(h * factor))]
  }

  let previous = 0,
    frames = 0,
    elapsed = 0,
    messageTimer = 0
  function invalidate() {
    if (!request && !document.hidden && !signal.aborted) request = requestAnimationFrame(render)
  }
  function reset() {
    orbit.stop()
    Object.assign(state, initial(reduced.matches))
    auto = new AdaptiveQuality(mobile.matches)
    ui.sync()
  }
  function tour() {
    const starting = state.tour === null
    orbit.stop()
    if (starting) {
      state.paused = false
      orbit.select(0)
      Object.assign(state, { time: 0, speed: 1, tour: 0 })
      previous = 0
    }
    ui.dismiss()
    ui.sync()
  }

  function notify(text: string) {
    if (signal.aborted || byId('ui').hidden) return
    byId('message').textContent = text
    clearTimeout(messageTimer)
    messageTimer = window.setTimeout(() => {
      byId('message').textContent = ''
    }, 2800)
  }

  function draw(large = false) {
    const [w, h] = dimensions(large)
    graphics!.draw(state, w, h, large ? 'High' : profile())
  }
  function save(large: boolean) {
    byId<HTMLDialogElement>('capture').close()
    try {
      // toBlob snapshots the composited canvas synchronously, before WebGL discards it.
      draw(large)
      canvas.toBlob((blob) => {
        if (!blob || signal.aborted) return notify('Could not encode the image. Try a smaller size.')
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.download = 'beyond-the-horizon' + (large ? '-large' : '') + '.png'
        a.href = url
        a.click()
        setTimeout(() => URL.revokeObjectURL(url), 30000)
        notify('PNG saved')
      }, 'image/png')
    } catch (error) {
      console.error(error)
      notify('Could not save the image. Try a smaller size.')
    } finally {
      if (large) draw()
      previous = 0
      invalidate()
    }
  }

  const ui = interfaceFor(state, signal, {
    invalidate,
    reset,
    tour,
    save,
    dimensions,
    preset: (index) => {
      orbit.select(index)
      ui.dismiss()
      ui.sync()
    },
    move: (x, y, scale) => {
      orbit.manual(x, y, scale)
      ui.dismiss()
      ui.sync()
    },
  })
  const held = gestures(
    canvas,
    orbit,
    () => {
      ui.dismiss()
      if (byId('tour').classList.contains('active')) ui.sync()
      else {
        ui.indicateView()
        invalidate()
      }
    },
    signal,
  )

  function render(now: number) {
    request = 0
    const ms = previous ? Math.max(0, now - previous) : 0
    previous = now
    const dt = Math.min(0.1, ms / 1000)
    const view = state.view,
      touring = state.tour !== null
    timeline(state, dt)
    const moving = orbit.tick(dt, held())
    if (view !== state.view || touring !== (state.tour !== null)) ui.sync()
    if (state.quality === 'Auto' && !state.paused) auto.measure(ms)
    try {
      draw()
      if (!canvas.classList.contains('ready')) canvas.classList.add('ready')
    } catch (error) {
      fallback(error)
      return
    }
    if (ms) {
      elapsed += ms
      frames++
    }
    if (elapsed >= 750 || state.paused) {
      ui.measure(profile(), state.paused ? null : (1000 * frames) / elapsed)
      frames = elapsed = 0
    }
    if (!state.paused || (moving && !held())) invalidate()
    else previous = 0
  }

  canvas.addEventListener(
    'webglcontextlost',
    (e) => {
      e.preventDefault()
      fallback(new Error('The graphics context was lost. Reload to start it again.'))
    },
    { signal },
  )
  window.addEventListener('resize', invalidate, { signal })
  document.addEventListener(
    'visibilitychange',
    () => {
      previous = 0
      if (document.hidden) {
        cancelAnimationFrame(request)
        request = 0
      } else invalidate()
    },
    { signal },
  )
  window.addEventListener(
    'pagehide',
    (e) => {
      if (!e.persisted) shutdown()
    },
    { signal },
  )
  reduced.addEventListener(
    'change',
    () => {
      if (reduced.matches) {
        orbit.stop()
        state.paused = true
        ui.sync()
      }
    },
    { signal },
  )
  graphics = makeRenderer(canvas)
  if (query.get('lensing') === '0') state.lensing = false
  if (query.get('capture') === '1') byId('ui').hidden = true
  if (query.get('tour') === '1' && !reduced.matches) tour()
  if (query.has('at')) {
    const time = Math.min(tourDuration, Math.max(0, Number(query.get('at')) || 0))
    orbit.stop()
    state.paused = false
    state.tour = time
    timeline(state, 0)
    Object.assign(state, { tour: null, paused: true, quality: 'High' })
  }
  ui.sync()
}

try {
  start()
} catch (error) {
  fallback(error)
}
if (import.meta.hot) import.meta.hot.dispose(shutdown)
