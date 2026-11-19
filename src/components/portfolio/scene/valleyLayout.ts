import { Vector3 } from 'three'
import { getHillHeight } from './hillGeometry'

export const imageWidth = 210
export const backdropWidth = imageWidth * 3.2
export const imageHeight = imageWidth * 1440 / 2560
export const imageDepth = 100
export const imageVerticalOffset = 150
export const imageTop = 10 + imageVerticalOffset / 900 * imageDepth

export const valleyRoads = [
  { start: [0.12, 0.345], control: [0.22, 0.31], end: [0.34, 0.318] },
  { start: [0.29, 0.33], control: [0.54, 0.285], end: [0.79, 0.312] },
  { start: [0.4, 0.322], control: [0.46, 0.3], end: [0.53, 0.29] },
  { start: [0.65, 0.3], control: [0.72, 0.33], end: [0.81, 0.318] },
  { start: [0.79, 0.318], control: [0.92, 0.29], end: [1.12, 0.325] },
  { start: [0.29, 0.318], control: [0.17, 0.277], end: [0.085, 0.266] },
  { start: [0.20, 0.329], control: [0.12, 0.287], end: [0.06, 0.269] },
  { start: [0.015, 0.348], control: [0.025, 0.284], end: [0.085, 0.266] },
  { start: [0.10, 0.342], control: [0.025, 0.299], end: [0.06, 0.269] },
]

export const tunnelRoadIndices = [5, 7]
export const tunnelRailIndices = [6, 8]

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
