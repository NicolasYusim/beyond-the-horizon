export type Pose = { azimuth: number; elevation: number; span: number; roll: number }
export const presets: Pose[] = [
  { azimuth: 0.4, elevation: 0.123, span: 14.15, roll: 0.175 },
  { azimuth: 0.93, elevation: 0.033, span: 13.1, roll: -0.035 },
  { azimuth: 1.58, elevation: 0.94, span: 24.5, roll: 0.31 },
]

export const tourDuration = 23
const departure = 2.6,
  arc = 8.6,
  lift = 11.2,
  arrival = 21.5

export function mixPose(from: Pose, to: Pose, progress: number): Pose {
  const t = Math.max(0, Math.min(1, progress))
  if (t === 0) return { ...from }
  const eased = t * t * (3 - 2 * t)
  const delta = to.azimuth - from.azimuth
  return {
    azimuth: from.azimuth + Math.atan2(Math.sin(delta), Math.cos(delta)) * eased,
    elevation: from.elevation + (to.elevation - from.elevation) * eased,
    span: from.span + (to.span - from.span) * eased,
    roll: from.roll + (to.roll - from.roll) * eased,
  }
}

// Keep the Arc still for 2.6 seconds. During the ascent let the lens
// pull back a little before the near edge sweeps across the foreground.
export function tourPose(seconds: number): Pose {
  if (seconds <= departure) return { ...presets[0] }
  if (seconds < arc) return mixPose(presets[0], presets[1], (seconds - departure) / (arc - departure))
  if (seconds <= lift) return { ...presets[1] }
  if (seconds >= arrival) return { ...presets[2] }
  const t = (seconds - lift) / (arrival - lift)
  const pose = mixPose(presets[1], presets[2], t)
  const eased = t * t * (3 - 2 * t)
  pose.elevation -= (presets[2].elevation - presets[1].elevation) * 0.48 * eased * (1 - eased)
  return pose
}

export function tourView(seconds: number) {
  if (seconds <= departure) return 0
  if (seconds >= arc && seconds <= lift) return 1
  return seconds >= arrival ? 2 : -1
}
