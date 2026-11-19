import { BufferGeometry, DynamicDrawUsage, Float32BufferAttribute, Group, PerspectiveCamera, Points, Vector3 } from 'three'
import { noise } from './hillGeometry'
import type { Camera } from './projection'
import { updateSceneCamera } from './sceneCamera'
import { createValleyLightMaterial } from './valleyLightMaterial'
import { ShootingStar } from './ShootingStar'

class SatellitePass {
  readonly group = new Group()
  private camera = new PerspectiveCamera()
  private start = new Vector3()
  private end = new Vector3()
  private position = new Vector3()
  private time = 0
  private nextTime = 20
  private sequence = 0
  private event: { start: number; duration: number } | undefined
  private points: Points<BufferGeometry, ReturnType<typeof createValleyLightMaterial>>

  constructor() {
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new Float32BufferAttribute([0, 0, 0], 3).setUsage(DynamicDrawUsage))
    geometry.setAttribute('brightness', new Float32BufferAttribute([0], 1).setUsage(DynamicDrawUsage))
    geometry.setAttribute('lightSize', new Float32BufferAttribute([3], 1))
    geometry.setAttribute('color', new Float32BufferAttribute([0.78, 0.86, 1], 3))
    this.points = new Points(geometry, createValleyLightMaterial())
    this.points.name = 'Satellite'
    this.points.renderOrder = -890
    this.points.frustumCulled = false
    this.points.visible = false
    this.group.add(this.points)
  }

  get active() {
    return this.group.visible && this.points.visible
  }

  update(camera: Camera, delta: number, reducedMotion: boolean) {
    this.group.visible = !reducedMotion
    if (reducedMotion) return
    this.time += Math.min(delta, 0.05)
    if (this.event && this.time >= this.event.start + this.event.duration) {
      this.event = undefined
      this.points.visible = false
    }
    if (!this.event && this.time >= this.nextTime) {
      const seed = 45000 + this.sequence++ * 20
      const duration = 18 + noise(seed) * 8
      this.event = { start: this.time, duration }
      updateSceneCamera(this.camera, camera)
      const direction = noise(seed + 1) > 0.5 ? 1 : -1
      const x = -0.88 * direction
      const y = 0.64 + noise(seed + 3) * 0.2
      this.start.set(x, y, 0.5).unproject(this.camera)
      this.end.set(0.88 * direction, y - 0.12, 0.5).unproject(this.camera)
      for (const point of [this.start, this.end]) {
        point.sub(this.camera.position).normalize().multiplyScalar(100).add(this.camera.position)
      }
      this.nextTime = this.time + duration + 35 + noise(seed + 5) * 30
      this.points.visible = true
    }
    if (!this.event) return
    const progress = (this.time - this.event.start) / this.event.duration
    const fade = Math.min(1, progress * 12, (1 - progress) * 12)
    const positions = this.points.geometry.getAttribute('position')
    const brightnesses = this.points.geometry.getAttribute('brightness')
    this.position.lerpVectors(this.start, this.end, progress)
    positions.setXYZ(0, this.position.x, this.position.y, this.position.z)
    brightnesses.setX(0, fade * 0.8)
    positions.needsUpdate = true
    brightnesses.needsUpdate = true
  }
}

export class SkyLightEvents {
  readonly group = new Group()
  private meteor = new ShootingStar()
  private satellite = new SatellitePass()

  constructor() {
    this.group.add(this.meteor.group, this.satellite.group)
  }

  get active() {
    return this.meteor.active || this.satellite.active
  }

  update(camera: Camera, delta: number, reducedMotion: boolean) {
    this.group.visible = !reducedMotion
    this.meteor.update(camera, delta, reducedMotion)
    this.satellite.update(camera, delta, reducedMotion)
  }
}
