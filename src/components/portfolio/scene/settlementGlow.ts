import { BufferGeometry, DataTexture, LinearFilter, RGBAFormat } from 'three'
import { backdropWidth, imageHeight, imageTop } from './valleyLayout'

const width = 1536
const height = 288

function blur(source: Float32Array, radius: number) {
  const horizontal = new Float32Array(source.length)
  const result = new Float32Array(source.length)
  const weights = Array.from({ length: radius * 2 + 1 }, (_, index) => Math.exp(-0.5 * Math.pow((index - radius) / (radius / 2), 2)))
  const total = weights.reduce((sum, weight) => sum + weight, 0)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let value = 0
      for (let offset = -radius; offset <= radius; offset++) {
        const column = Math.max(0, Math.min(width - 1, x + offset))
        value += source[y * width + column] * weights[offset + radius]
      }
      horizontal[y * width + x] = value / total
    }
  }
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let value = 0
      for (let offset = -radius; offset <= radius; offset++) {
        const row = Math.max(0, Math.min(height - 1, y + offset))
        value += horizontal[row * width + x] * weights[offset + radius]
      }
      result[y * width + x] = value / total
    }
  }
  return result
}

export function createSettlementGlow(geometry: BufferGeometry, settlementLightCount: number) {
  const density = new Float32Array(width * height)
  const positions = geometry.getAttribute('position')
  for (let index = 0; index < settlementLightCount; index++) {
    const x = (positions.getX(index) / backdropWidth + 0.5) * (width - 1)
    const y = (1 - (imageTop - positions.getY(index)) / imageHeight) * (height - 1)
    const left = Math.floor(x)
    const bottom = Math.floor(y)
    for (let row = 0; row <= 1; row++) {
      for (let column = 0; column <= 1; column++) {
        const pixelX = left + column
        const pixelY = bottom + row
        if (pixelX < 0 || pixelX >= width || pixelY < 0 || pixelY >= height) continue
        density[pixelY * width + pixelX] += (1 - Math.abs(x - pixelX)) * (1 - Math.abs(y - pixelY))
      }
    }
  }
  const local = blur(density, 2)
  for (let index = 0; index < local.length; index++) local[index] = 1 - Math.exp(-Math.max(0, local[index] - 0.18) * 5)
  const soft = blur(local, 4)
  const haze = blur(local, 14)
  const pixels = new Uint8Array(width * height * 4)
  for (let index = 0; index < local.length; index++) {
    pixels[index * 4] = Math.round(soft[index] * 255)
    pixels[index * 4 + 1] = Math.round(haze[index] * 255)
    pixels[index * 4 + 3] = 255
  }
  const texture = new DataTexture(pixels, width, height, RGBAFormat)
  texture.magFilter = LinearFilter
  texture.minFilter = LinearFilter
  texture.needsUpdate = true
  return texture
}
