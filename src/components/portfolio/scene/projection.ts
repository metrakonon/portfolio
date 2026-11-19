import { PerspectiveCamera, Vector3 } from 'three'
import { updateSceneCamera } from './sceneCamera'

export type Point = { x: number; y: number }
export type Camera = {
  pitch: number
  yaw: number
  pointer: Point
  width: number
  height: number
  night?: number
  sunVisibility?: number
  motion?: { roll: number; x: number; y: number; z: number }
}

const projectionCamera = new PerspectiveCamera()
const projected = new Vector3()

export function project(point: Point, depth: number, camera: Camera): Point {
  updateSceneCamera(projectionCamera, camera)
  projected.set((point.x - 800) / 900 * depth, (520 - point.y) / 900 * depth, -depth).project(projectionCamera)
  return {
    x: (projected.x + 1) * camera.width / 2,
    y: (1 - projected.y) * camera.height / 2,
  }
}

