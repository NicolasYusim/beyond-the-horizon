import type { State } from './state.ts'

export const byId = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const input = (id: string) => byId<HTMLInputElement>(id)

export function interfaceFor(
  state: State,
  signal: AbortSignal,
  actions: {
    invalidate: () => void
    preset: (index: number) => void
    reset: () => void
    tour: () => void
    save: (large: boolean) => void
    dimensions: (large: boolean) => number[]
    move: (x: number, y: number, scale: number) => void
  },
) {
  const canvas = byId('sky')
  const buttons = Array.from(document.querySelectorAll('nav button'))
  const pause = byId('pause')
  const tour = byId('tour')
  const quality = byId<HTMLSelectElement>('quality')
  const ui = byId('ui')
  const stats = byId('stats')
  const dialog = () => document.querySelector<HTMLDialogElement>('dialog[open]')
  document.querySelectorAll('svg').forEach((icon) => icon.setAttribute('aria-hidden', 'true'))

  function updateSize() {
    if (!byId<HTMLDialogElement>('capture').open) return
    for (const id of ['large', 'normal']) {
      byId(id).querySelector('span')!.textContent = actions.dimensions(id === 'large').join(' × ')
    }
  }
  document.querySelectorAll<HTMLButtonElement>('[data-panel]').forEach((button) => {
    button.addEventListener(
      'click',
      () => {
        const panel = byId<HTMLDialogElement>(button.dataset.panel!)
        button.focus()
        panel.showModal()
        updateSize()
      },
      { signal },
    )
  })
  document.querySelectorAll('dialog').forEach((panel) => {
    panel.querySelector('.close')!.addEventListener('click', () => panel.close(), { signal })
    panel.addEventListener(
      'click',
      (event) => {
        if (event.target !== panel) return
        const rect = panel.getBoundingClientRect()
        if (
          event.clientX < rect.left ||
          event.clientX > rect.right ||
          event.clientY < rect.top ||
          event.clientY > rect.bottom
        )
          panel.close()
      },
      { signal },
    )
  })

  let active = -2
  function indicateView() {
    if (active === state.view) return
    active = state.view
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(state.view === i)))
  }
  function sync() {
    indicateView()
    const action = state.paused ? 'Play' : 'Pause'
    pause.title = action + ' (Space)'
    pause.setAttribute('aria-label', action + ' animation')
    pause.querySelector('path')!.setAttribute('d', state.paused ? 'M6 4l13 8-13 8z' : 'M8 5v14m8-14v14')
    const touring = state.tour !== null
    tour.classList.toggle('active', touring)
    tour.querySelector('span')!.textContent = touring ? 'Stop Tour' : 'Cinematic Tour'
    tour.querySelector('path')!.setAttribute('d', touring ? 'M5 5h14v14H5z' : 'M6 4l13 8-13 8z')
    input('exposure').value = String(Math.log2(state.exposure))
    const ev = input('exposure').valueAsNumber
    byId('ev').textContent = (ev > 0 ? '+' : '') + ev.toFixed(1) + ' EV'
    input('speed').value = String(state.speed)
    byId('rate').textContent = state.speed.toFixed(1) + '×'
    input('bloom').checked = state.bloom
    input('lensing').checked = state.lensing
    quality.value = state.quality
    byId('diagnostic').hidden = state.lensing
    actions.invalidate()
  }
  function toggleUI() {
    ui.hidden = !ui.hidden
    byId('restore').hidden = !ui.hidden
    byId('message').textContent = ''
    canvas.focus({ preventScroll: true })
  }
  function togglePause() {
    state.paused = !state.paused
    sync()
  }

  buttons.forEach((button, i) => button.addEventListener('click', () => actions.preset(i), { signal }))
  const handlers: Record<string, () => void> = {
    hide: toggleUI,
    restore: toggleUI,
    pause: togglePause,
    reset: actions.reset,
    tour: actions.tour,
    normal: () => actions.save(false),
    large: () => actions.save(true),
  }
  for (const [id, handler] of Object.entries(handlers))
    byId(id).addEventListener('click', handler, { signal })
  byId('settings').addEventListener(
    'input',
    (event) => {
      state.exposure = 2 ** input('exposure').valueAsNumber
      state.speed = input('speed').valueAsNumber
      if (event.target === input('speed') && state.tour !== null) actions.tour()

      state.bloom = input('bloom').checked
      state.lensing = input('lensing').checked
      state.quality = quality.value as State['quality']
      sync()
    },
    { signal },
  )

  window.addEventListener(
    'keydown',
    (e) => {
      if (
        dialog() ||
        e.metaKey ||
        e.altKey ||
        e.ctrlKey ||
        (e.target instanceof HTMLElement && e.target.matches('input,select,textarea,[contenteditable]'))
      )
        return
      const key = e.key.toLowerCase()
      if (e.repeat && ['h', 'r', ' '].includes(key)) return
      if (key === 'h') toggleUI()
      else if (key === 'r') actions.reset()
      else if (key === ' ' && !(e.target instanceof HTMLButtonElement)) togglePause()
      else if (key === '+' || key === '=' || key === '-') actions.move(0, 0, key === '-' ? 1.1 : 1 / 1.1)
      else if (e.target === canvas && key.startsWith('arrow')) {
        actions.move(
          key === 'arrowleft' ? -0.06 : key === 'arrowright' ? 0.06 : 0,
          key === 'arrowup' ? 0.032 : key === 'arrowdown' ? -0.032 : 0,
          1,
        )
      } else return
      e.preventDefault()
    },
    { signal },
  )

  function measure(profile: string, fps: number | null) {
    const [w, h] = actions.dimensions(false)
    stats.textContent =
      profile + ' · ' + w + ' × ' + h + ' · ' + (fps === null ? 'Paused' : fps.toFixed(1) + ' FPS')
    updateSize()
  }
  return { sync, measure, indicateView, dismiss: () => byId('hint').classList.add('used') }
}
