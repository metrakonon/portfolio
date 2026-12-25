import {
  ACESFilmicToneMapping, Frustum, Matrix4, Mesh, MeshBasicMaterial, PerspectiveCamera, Points, Scene, SkinnedMesh, SRGBColorSpace, TextureLoader, WebGLRenderer, type Object3D,
} from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { mobileViewportQuery } from '../../../mobileViewport'
import { SceneEnvironment } from './SceneEnvironment'
import { SceneModels } from './SceneModels'
import { updateSceneCamera } from './sceneCamera'
import type { Camera } from './projection'

export class HillsideRenderer {
  private renderer: WebGLRenderer
  private mobileViewport = window.matchMedia(mobileViewportQuery)
  private scene = new Scene()
  private camera = new PerspectiveCamera()
  private environment: SceneEnvironment
  private models: SceneModels | undefined
  private projection = new Matrix4()
  private frustum = new Frustum()
  private controller = new AbortController()
  private disposed = false
  private valleyTextureLoaded = false
  private dirty = true
  private lastPose = ''
  private lastSkyFrame = 0

  constructor(canvas: HTMLCanvasElement, onFailure: () => void) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' })
    this.renderer.outputColorSpace = SRGBColorSpace
    this.renderer.toneMapping = ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.05
    this.renderer.setClearColor('#0b1b35')
    const valleyTexture = new TextureLoader().load('/image/scene.webp', () => {
      if (this.disposed) return
      this.valleyTextureLoaded = true
      this.dirty = true
    }, undefined, onFailure)
    valleyTexture.colorSpace = SRGBColorSpace
    this.environment = new SceneEnvironment(valleyTexture)
    this.scene.add(this.environment.group)
    void this.loadModels().catch(error => {
      if (!this.disposed && error instanceof Error && error.name !== 'AbortError') onFailure()
    })
  }

  private async loadModels() {
    const response = await fetch('/scene/scene.glb', { signal: this.controller.signal })
    if (!response.ok) throw new Error('Unable to load scene')
    const bytes = await response.arrayBuffer()
    if (this.disposed) return
    const gltf = await new GLTFLoader().parseAsync(bytes, '/scene/')
    const models = new SceneModels(gltf, this.environment.night)
    if (this.disposed) {
      this.disposeGeometry(models.group)
      models.dispose()
      return
    }
    this.models = models
    this.scene.add(models.group)
    this.dirty = true
  }

  get loadProgress() {
    return 20 + (this.valleyTextureLoaded ? 30 : 0) + (this.models ? 30 : 0)
  }

  resize(width: number, height: number) {
    const pixelRatio = Math.min(window.devicePixelRatio || 1, this.mobileViewport.matches ? 1 : 1.5)
    if (this.renderer.getPixelRatio() !== pixelRatio) this.renderer.setPixelRatio(pixelRatio)
    this.renderer.setSize(width, height, false)
    this.dirty = true
  }

  render(camera: Camera, delta: number, time: number, reducedMotion: boolean, pointer: { x: number; y: number; active: boolean }) {
    updateSceneCamera(this.camera, camera)
    this.projection.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse)
    this.frustum.setFromProjectionMatrix(this.projection)
    const visible = this.models?.isVisible(this.frustum) ?? false
    const pose = `${[camera.pitch, camera.yaw, camera.night ?? 0, camera.sunVisibility ?? 1, camera.pointer.x, camera.pointer.y, camera.motion?.roll ?? 0, camera.motion?.x ?? 0, camera.motion?.y ?? 0, camera.motion?.z ?? 0].map(value => value.toFixed(5)).join(',')},${reducedMotion}`
    if (visible) {
      if (!reducedMotion) this.models?.updateTreeHover(pointer, this.projection)
      this.models?.update(delta, reducedMotion)
    }
    this.environment.update(camera, delta, reducedMotion)
    const animateSky = !reducedMotion && (this.environment.hasActiveSkyEvent || time - this.lastSkyFrame >= 1 / 30)
    if (this.dirty || pose !== this.lastPose || visible && !reducedMotion || animateSky) {
      this.renderer.render(this.scene, this.camera)
      this.dirty = false
      this.lastPose = pose
      this.lastSkyFrame = time
      return this.valleyTextureLoaded && this.models !== undefined
    }
    return false
  }

  private disposeGeometry(root: Object3D) {
    root.traverse(object => {
      if (object instanceof Mesh || object instanceof Points) object.geometry.dispose()
      if (object instanceof SkinnedMesh) object.skeleton.dispose()
    })
  }

  dispose() {
    this.disposed = true
    this.controller.abort()
    this.environment.dispose()
    this.models?.dispose()
    this.disposeGeometry(this.scene)
    this.environment.group.traverse(object => {
      if (!(object instanceof Mesh) && !(object instanceof Points)) return
      const materials = Array.isArray(object.material) ? object.material : [object.material]
      for (const material of materials) {
        if (material instanceof MeshBasicMaterial) material.map?.dispose()
        material.dispose()
      }
    })
    this.renderer.dispose()
    this.renderer.forceContextLoss()
  }
}
