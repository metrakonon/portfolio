import { PerspectiveCamera } from 'three'
import type { Camera } from './projection'
import { getSceneFrame, getScenePitch } from './sceneFraming'

export function updateSceneCamera(target: PerspectiveCamera, camera: Camera) {
  const frame = getSceneFrame(camera.width, camera.height)
  target.fov = Math.atan(camera.height / (2 * frame.focal)) * 360 / Math.PI
  target.aspect = camera.width / camera.height
  target.near = 0.03
  target.far = 1000
  target.updateProjectionMatrix()
  target.projectionMatrix.elements[9] = frame.originY / camera.height * 2 - 1
  target.projectionMatrixInverse.copy(target.projectionMatrix).invert()
  target.rotation.set(getScenePitch(camera.pitch, camera.width, camera.height), -camera.yaw, 0, 'YXZ')
  target.position.set(-camera.pointer.x * 22 / 900, camera.pointer.y * 12 / 900, 0)
  target.updateMatrixWorld(true)
}
