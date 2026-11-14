export type Point = { x: number; y: number }
export type Camera = { pitch: number; yaw: number; pointer: Point; width: number; height: number }

export function project(point: Point, depth: number, camera: Camera): Point {
  const frame = getSceneFrame(camera.width, camera.height)
  const x = (point.x - 800) / 900 * depth
  const y = (520 - point.y) / 900 * depth
  const horizontal = x * Math.cos(camera.yaw) - depth * Math.sin(camera.yaw)
  const forward = depth * Math.cos(camera.yaw) + x * Math.sin(camera.yaw)
  const pitch = getScenePitch(camera.pitch, camera.width, camera.height)
  const sine = Math.sin(pitch)
  const cosine = Math.cos(pitch)
  const distance = forward * cosine + y * sine
  const movement = 1 / depth
  return {
    x: frame.originX + frame.focal * horizontal / distance + camera.pointer.x * movement * 22 * frame.scale,
    y: frame.originY - frame.focal * (y * cosine - forward * sine) / distance + camera.pointer.y * movement * 12 * frame.scale,
  }
}

import { getSceneFrame, getScenePitch } from './sceneFraming'

