import { BufferGeometry, Float32BufferAttribute } from 'three'
import { getHillBackDepth, getHillSurfaceHeight } from './hillProfile'

export function getGroundHeight(x: number) {
  return getHillSurfaceHeight(x)
}

export function createGroundSurface() {
  const positions: number[] = []
  const indices: number[] = []
  const columns = 160
  const rows = 24
  for (let column = 0; column <= columns; column++) {
    const x = -10 + column / columns * 20
    const back = -getHillBackDepth(x)
    for (let row = 0; row <= rows; row++) {
      const z = back + (-0.1 - back) * row / rows
      positions.push(x, getGroundHeight(x), z)
      if (column === columns || row === rows) continue
      const a = column * (rows + 1) + row
      const b = a + rows + 1
      indices.push(a, a + 1, b, a + 1, b + 1, b)
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}
