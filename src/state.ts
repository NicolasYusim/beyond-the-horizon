import { art, profiles, type Profile, type Quality } from './config.ts'
import { presets, mixPose, tourDuration, tourPose, tourView, type Pose } from './presets.ts'

export function initial(reduced: boolean) {
  return {
    pose: { ...presets[0] },
    view: 0,
    paused: reduced,
    time: 0,
    speed: 1,
    quality: 'Auto' as Quality,
    exposure: art.exposure,
    bloom: true,
    lensing: true,
    tour: null as number | null,
  }
}
export type State = ReturnType<typeof initial>

export function timeline(state: State, dt: number) {
  if (state.paused) return
  if (state.tour === null) {
    state.time += dt * state.speed
    return
  }
  const t = Math.min(tourDuration, state.tour + dt)
  state.time = t
  state.pose = tourPose(t)
  state.view = tourView(t)
  state.tour = t === tourDuration ? null : t
}

export function camera(state: State, reduced: () => boolean) {
  let transition: { from: Pose; to: Pose; t: number } | null = null
  let vx = 0,
    vy = 0

  function stop() {
    if (transition) state.view = -1
    transition = null
    state.tour = null
    vx = vy = 0
  }
  function select(i: number) {
    stop()
    state.view = i
    if (reduced() || state.paused) state.pose = { ...presets[i] }
    else transition = { from: { ...state.pose }, to: presets[i], t: 0 }
  }
  function rotate(x: number, y: number) {
    state.pose.azimuth += x
    state.pose.elevation = Math.max(0.021, Math.min(1.5, state.pose.elevation + y))
  }
  function manual(x = 0, y = 0, scale = 1, seconds = 0) {
    stop()
    if (x || y || scale !== 1) state.view = -1
    rotate(x, y)
    state.pose.span = Math.min(32, Math.max(8.2, state.pose.span * scale))
    if (seconds && !reduced()) {
      vx = Math.max(-1.4, Math.min(1.4, x / seconds))
      vy = Math.max(-0.85, Math.min(0.85, y / seconds))
    }
  }
  function tick(dt: number, held: boolean) {
    if (transition && !state.paused) {
      transition.t += dt / 1.75
      state.pose = mixPose(transition.from, transition.to, transition.t)
      if (transition.t >= 1) transition = null
    } else if (!held && (vx || vy)) {
      const decay = Math.exp(-dt * 11)
      rotate((vx * (1 - decay)) / 11, (vy * (1 - decay)) / 11)
      vx *= decay
      vy *= decay
      if (Math.hypot(vx, vy) < 0.001) vx = vy = 0
    }
    return Boolean(vx || vy)
  }
  return { manual, stop, select, tick }
}

const steps: Profile[] = ['Low', 'Medium', 'High']
export class AdaptiveQuality {
  index: number
  average = 0
  elapsed = 0
  recovery = 0
  mobile: boolean

  constructor(mobile: boolean) {
    this.mobile = mobile
    this.index = 1
  }
  get current() {
    return steps[this.index]
  }
  measure(ms: number) {
    if (ms <= 0 || ms > 500) return
    this.average += (ms - this.average) * (this.average ? 0.06 : 1)
    this.elapsed += ms
    this.recovery = Math.max(0, this.recovery - ms)
    if (this.elapsed < 4000) return
    const down = this.average > (this.mobile ? 39 : 23)
    const up = !this.recovery && this.average < (this.mobile ? 23 : 17.6)
    if (down || up) {
      this.index = Math.max(0, Math.min(this.mobile ? 1 : 2, this.index + (down ? -1 : 1)))
      if (down) this.recovery = 30000
      this.elapsed = 0
    }
  }
}

export function renderSize(w: number, h: number, ratio: number, profile: Profile) {
  const limits = profiles[profile]
  const scale = Math.min(ratio, limits.ratio, Math.sqrt(limits.pixels / (w * h)), 4096 / Math.max(w, h))
  return [Math.max(1, Math.round(w * scale)), Math.max(1, Math.round(h * scale))]
}
