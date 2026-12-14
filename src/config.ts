export const art = {
  seed: 41771,
  inner: 2.52,
  outer: 14,
  glow: 0.195,
  exposure: 1,
}

export const profiles = {
  Low: { pixels: 710_000, ratio: 1.4, levels: 4, samples: 1 },
  Medium: { pixels: 1_600_000, ratio: 2, levels: 5, samples: 2 },
  High: { pixels: 3_700_000, ratio: 2, levels: 6, samples: 3 },
}

export type Profile = keyof typeof profiles
export type Quality = Profile | 'Auto'
