import { AdditiveBlending, Group, Mesh, PerspectiveCamera, PlaneGeometry, ShaderMaterial, Vector2, Vector3 } from 'three'
import { noise } from './hillGeometry'
import type { Camera } from './projection'
import { updateSceneCamera } from './sceneCamera'

export class ShootingStar {
  readonly group = new Group()
  private camera = new PerspectiveCamera()
  private start = new Vector3()
  private end = new Vector3()
  private time = 0
  private nextTime = 1
  private sequence = 0
  private event: { start: number; duration: number } | undefined
  private material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: AdditiveBlending,
    uniforms: {
      head: { value: new Vector3() },
      tail: { value: new Vector3() },
      resolution: { value: new Vector2() },
      strength: { value: 0 },
    },
    vertexShader: `
      uniform vec3 head;
      uniform vec3 tail;
      uniform vec2 resolution;
      varying vec2 pixel;
      varying vec2 headPixel;
      varying vec2 tailPixel;
      void main() {
        vec4 headClip = projectionMatrix * viewMatrix * vec4(head, 1.0);
        vec4 tailClip = projectionMatrix * viewMatrix * vec4(tail, 1.0);
        headPixel = (headClip.xy / headClip.w * 0.5 + 0.5) * resolution;
        tailPixel = (tailClip.xy / tailClip.w * 0.5 + 0.5) * resolution;
        vec2 lower = min(headPixel, tailPixel) - 8.0;
        vec2 upper = max(headPixel, tailPixel) + 8.0;
        pixel = mix(lower, upper, uv);
        gl_Position = vec4(pixel / resolution * 2.0 - 1.0, 1.0, 1.0);
      }
    `,
    fragmentShader: `
      uniform float strength;
      varying vec2 pixel;
      varying vec2 headPixel;
      varying vec2 tailPixel;
      void main() {
        vec2 path = headPixel - tailPixel;
        float along = clamp(dot(pixel - tailPixel, path) / max(dot(path, path), 0.001), 0.0, 1.0);
        float distance = length(pixel - mix(tailPixel, headPixel, along));
        float width = mix(0.1, 0.45, along);
        float trail = exp(-distance * distance / (width * width)) * pow(along, 2.4);
        float halo = exp(-distance * distance / 1.5) * pow(along, 3.0) * 0.06;
        float headDistance = length(pixel - headPixel);
        float core = exp(-headDistance * headDistance / 0.45);
        float glow = exp(-headDistance * headDistance / 2.0) * 0.1;
        float light = (trail * 0.65 + halo + core + glow) * strength;
        gl_FragColor = vec4(mix(vec3(0.6, 0.78, 1.0), vec3(1.0, 0.97, 0.9), core), light);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
  private streak = new Mesh(new PlaneGeometry(2, 2), this.material)

  constructor() {
    this.streak.name = 'Shooting star'
    this.streak.renderOrder = -890
    this.streak.frustumCulled = false
    this.streak.visible = false
    this.group.add(this.streak)
  }

  get active() {
    return this.group.visible && this.streak.visible
  }

  update(camera: Camera, delta: number, reducedMotion: boolean) {
    this.group.visible = !reducedMotion
    if (reducedMotion) return
    this.time += Math.min(delta, 0.05)
    if (this.event && this.time >= this.event.start + this.event.duration) {
      this.event = undefined
      this.streak.visible = false
      this.material.uniforms.strength.value = 0
    }
    if (!this.event && this.time >= this.nextTime) {
      const seed = 45000 + this.sequence++ * 20
      const duration = 0.85 + noise(seed) * 0.35
      this.event = { start: this.time, duration }
      updateSceneCamera(this.camera, camera)
      const direction = noise(seed + 1) > 0.5 ? 1 : -1
      const x = (noise(seed + 2) - 0.5) * 0.6 - direction * 0.25
      const intro = camera.pitch < 0.3
      const y = intro ? 0.78 + noise(seed + 3) * 0.08 : 0.65 + noise(seed + 3) * 0.15
      this.start.set(x, y, 0.5).unproject(this.camera)
      this.end.set(x + direction * 0.7, y - (intro ? 0.14 : 0.3), 0.5).unproject(this.camera)
      for (const point of [this.start, this.end]) point.sub(this.camera.position).normalize().multiplyScalar(100).add(this.camera.position)
      this.nextTime = this.time + duration + 11 + noise(seed + 4) * 8
      this.streak.visible = true
    }
    if (!this.event) return
    const progress = (this.time - this.event.start) / this.event.duration
    const travel = progress ** 1.08
    const length = 0.08 * Math.sin(Math.PI * progress) ** 0.65
    this.material.uniforms.head.value.lerpVectors(this.start, this.end, travel)
    this.material.uniforms.tail.value.lerpVectors(this.start, this.end, Math.max(0, travel - length))
    this.material.uniforms.resolution.value.set(camera.width, camera.height)
    this.material.uniforms.strength.value = Math.sin(Math.PI * progress) ** 0.7
  }
}
