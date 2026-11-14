import { Vector3 } from 'three'
import { getHillHeight } from './hillGeometry'

export const imageWidth = 210
export const backdropWidth = imageWidth * 3
export const imageHeight = imageWidth * 1440 / 2560
export const imageDepth = 100
export const imageVerticalOffset = 150
export const imageTop = 10 + imageVerticalOffset / 900 * imageDepth

export const valleyRoads = [
  { start: [0.12, 0.325], control: [0.17, 0.29], end: [0.21, 0.287] },
  { start: [0.28, 0.345], control: [0.43, 0.337], end: [0.38, 0.309] },
  { start: [0.47, 0.265], control: [0.46, 0.297], end: [0.39, 0.295] },
  { start: [0.59, 0.335], control: [0.62, 0.305], end: [0.55, 0.292] },
  { start: [0.83, 0.285], control: [0.68, 0.265], end: [0.54, 0.289] },
]

export function getValleyPosition(u: number, v: number, target = new Vector3()) {
  return target.set((u - 0.5) * imageWidth, imageTop - (v - 0.008 - 60 / 1440) * imageHeight - 50 / 900 * imageDepth, -imageDepth)
}

export function clearsForeground(position: Vector3) {
  return 520 - position.y / imageDepth * 900 < getHillHeight(800 + position.x / imageDepth * 900) - 22
}

export function liftValleyLight(position: Vector3) {
  const u = position.x / imageWidth + 0.5
  const transition = Math.max(0, Math.min(1, (u - 0.4) / 0.1))
  const valleyCeiling = imageTop - (0.31 - 0.008 - 60 / 1440) * imageHeight - 50 / 900 * imageDepth
  const availableLift = Math.max(0, valleyCeiling - position.y)
  const lift = transition * transition * (3 - 2 * transition) * 60 / 900 * imageDepth
  position.y += Math.min(lift, availableLift)
}

export function getRoadPosition(roadIndex: number, t: number, target = new Vector3()) {
  const road = valleyRoads[roadIndex]
  const start = (1 - t) * (1 - t)
  const control = 2 * (1 - t) * t
  const end = t * t
  return getValleyPosition(
    start * road.start[0] + control * road.control[0] + end * road.end[0],
    start * road.start[1] + control * road.control[1] + end * road.end[1],
    target,
  )
}
