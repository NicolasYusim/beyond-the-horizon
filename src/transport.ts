// Lengths in Schwarzschild radii. The observer is static, outside all emitting matter.
export const distance = 19
export const critical = Math.sqrt(27) / 2
export const maxImpact = distance / Math.sqrt(1 - 1 / distance)
export const columns = 3073
export const intervals = 384
export const limit = 4 * Math.PI
export const captured = -1
export const unresolved = -2

const acceleration = (u: number) => u * (1.5 * u - 1)

// A radial fan is sufficient by spherical symmetry. Rows 1 onwards store
// inverse radius at equal angular intervals. Row zero stores the exit angle
// at infinity, or a negative status. Concentrate columns near the separatrix.
export function makeFan() {
  const data = new Float32Array(columns * (intervals + 2))
  const h = limit / intervals
  for (let i = 0; i < columns; i++) {
    const x = (3 * i) / (columns - 1) - 1
    const b = x < 0 ? critical * (1 - x * x) : critical + ((maxImpact - critical) * x * x) / 4
    let u = 1 / distance
    let v = Math.sqrt(Math.max(0, 1 - (b / maxImpact) ** 2)) / Math.max(1e-7, b)
    data[i] = unresolved
    data[i + columns] = u
    for (let j = 1; j <= intervals; j++) {
      if (data[i] === unresolved) {
        // Fourth-order Runge–Kutta on u'' + u = 3 u² / 2.
        const a1 = acceleration(u)
        const v2 = v + (h * a1) / 2
        const a2 = acceleration(u + (h * v) / 2)
        const v3 = v + (h * a2) / 2
        const a3 = acceleration(u + (h * v2) / 2)
        const v4 = v + h * a3
        const a4 = acceleration(u + h * v3)
        const next = u + (h * (v + 2 * v2 + 2 * v3 + v4)) / 6
        v += (h * (a1 + 2 * a2 + 2 * a3 + a4)) / 6
        if (next >= 1) data[i] = captured
        if (next <= 0) data[i] = h * (j - 1 + u / (u - next))
        u = Math.max(0, Math.min(1, next))
      }
      data[i + columns * (j + 1)] = u
    }
  }
  return data
}
