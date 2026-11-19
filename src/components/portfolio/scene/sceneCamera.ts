import { PerspectiveCamera } from 'three'
import type { Camera } from './projection'
import { getSceneFrame, getScenePitch } from './sceneFraming'

export function updateSceneCamera(target: PerspectiveCamera, camera: Camera) {
  const frame = getSceneFrame(camera.width, camera.height)
  const introMovement = 1 - Math.min(1, Math.max(0, camera.pitch / 0.4))
  const horizontalTravel = 22 + introMovement * 30
  target.fov = Math.atan(camera.height / (2 * frame.focal)) * 360 / Math.PI
  target.aspect = camera.width / camera.height
  target.near = 0.03
  target.far = 1000
  target.updateProjectionMatrix()
  target.projectionMatrix.elements[9] = frame.originY / camera.height * 2 - 1
  target.projectionMatrixInverse.copy(target.projectionMatrix).invert()
  target.rotation.set(
    getScenePitch(camera.pitch, camera.width, camera.height) + camera.pointer.y * 0.004,
    -camera.yaw - camera.pointer.x * 0.008,
    (camera.motion?.roll ?? 0) - camera.pointer.x * 0.005,
    'YXZ',
  )
  target.position.set(
    (camera.motion?.x ?? 0) - camera.pointer.x * horizontalTravel / 900,
    (camera.motion?.y ?? 0) + camera.pointer.y * 12 / 900,
    camera.motion?.z ?? 0,
  )
  target.updateMatrixWorld(true)
}
