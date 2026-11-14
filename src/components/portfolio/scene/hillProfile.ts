const seatHeight = -1.2767990346992915
const foregroundDrop = 50 / 900 * 6

export function getHillSurfaceHeight(x: number) {
  const left = Math.max(0, Math.min(1, (-x - 0.6) / 1.1))
  const right = Math.max(0, Math.min(1, (x + 0.6) / 3.8))
  const parking = left * left * (3 - 2 * left)
  const rise = right * right * (3 - 2 * right)
  return seatHeight + (-1.35 - seatHeight) * parking + (-1.0345205325064808 - seatHeight) * rise - foregroundDrop
}

export function getHillBackDepth(x: number) {
  const distance = (x + 0.6) / 0.9
  const outskirts = Math.max(0, Math.min(1, (-x - 4) / 4))
  return 6 - 0.12 * Math.exp(-distance * distance) - outskirts * outskirts * (3 - 2 * outskirts) * 1.6
}
