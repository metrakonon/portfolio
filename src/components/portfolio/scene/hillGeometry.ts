import { getHillBackDepth, getHillSurfaceHeight } from './hillProfile'

export const noise = (seed: number) => {
  const value = Math.sin(seed * 127.1 + 311.7) * 43758.5453
  return value - Math.floor(value)
}

export const hillEdge: number[][] = []
for (let index = 0; index <= 1200; index++) {
  const x = -30 + index * 0.05
  const depth = getHillBackDepth(x)
  hillEdge.push([800 + x / depth * 900, 520 - getHillSurfaceHeight(x) / depth * 900])
}
export const hillShape = [...hillEdge, [hillEdge[hillEdge.length - 1][0], 6000], [hillEdge[0][0], 6000]]
export const hillDetails: number[][][] = []
hillEdge.forEach(([x, y], index) => {
  if (x < 500 || x > 1660 || (x > 580 && x < 850)) return
  if (noise(index + 3000) > 0.84) {
    const height = 4 + noise(index + 3100) * 9
    hillDetails.push([[x - 6, y + 2], [x - 9, y - height * 0.6], [x - 2, y - 2], [x, y - height], [x + 2, y - 3], [x + 8, y - height * 0.7], [x + 5, y + 2]])
  } else if (noise(index + 3200) > 0.96) {
    hillDetails.push([[x - 8, y + 2], [x - 6, y - 3], [x + 2, y - 5], [x + 9, y - 1], [x + 11, y + 3]])
  }
})

export function getHillHeight(x: number, edge = hillEdge) {
  const next = edge.findIndex(point => point[0] >= x)
  if (next <= 0) return edge[next === 0 ? 0 : edge.length - 1][1]
  const [leftX, leftY] = edge[next - 1]
  const [rightX, rightY] = edge[next]
  return leftY + (rightY - leftY) * (x - leftX) / (rightX - leftX)
}
