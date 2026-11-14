import {
  BufferGeometry, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial,
  PlaneGeometry, Points, PointsMaterial, Shape, ShapeGeometry, Texture,
} from 'three'
import { hillDetails, hillShape, noise } from './hillGeometry'
import type { Camera } from './projection'
import { foregroundColor } from './scenePalette'
import { createSunsetSky, updateSunsetSky } from './sunsetSky'
import { createMountainValley } from './mountainValley'
import { createSceneLighting } from './sceneLighting'
import { ValleyLightEvents } from './ValleyLightEvents'
import { createGroundSurface } from './foregroundGround'
import { alignForegroundLighting } from './foregroundLighting'

export class SceneEnvironment {
  readonly group = new Group()
  private sky = createSunsetSky()
  private terrain = new Group()
  private lightTime = 0
  private lightEvents = new ValleyLightEvents()
  private starMaterial = new PointsMaterial({ color: '#e4ebf5', size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0.65, depthWrite: false })

  constructor(valleyTexture?: Texture) {
    this.group.add(createSceneLighting())
    const sky = new Mesh(new PlaneGeometry(2, 2), this.sky)
    sky.frustumCulled = false
    sky.renderOrder = -1000
    this.group.add(sky)

    const positions: number[] = []
    for (let i = 0; i < 160; i++) {
      positions.push((noise(i + 10) * 2400 - 1200) / 900 * 100, (80 + noise(i + 120) * 2200) / 900 * 100, -100)
    }
    const stars = new Points(new BufferGeometry().setAttribute('position', new Float32BufferAttribute(positions, 3)), this.starMaterial)
    stars.name = 'Stars'
    stars.renderOrder = -900
    this.group.add(stars)

    this.terrain.name = 'Foreground hill'
    this.group.add(this.terrain)
    this.createTerrain()
    this.group.add(createMountainValley(valleyTexture), this.lightEvents.points)
  }

  private createTerrain() {
    for (const points of [hillShape, ...hillDetails]) {
      const depth = 8
      const outline = new Shape()
      points.forEach(([x, y], index) => {
        const worldX = (x - 800) / 900 * depth
        const worldY = (520 - y) / 900 * depth
        if (index === 0) outline.moveTo(worldX, worldY)
        else outline.lineTo(worldX, worldY)
      })
      outline.closePath()
      const mesh = new Mesh(new ShapeGeometry(outline), new MeshStandardMaterial({ color: foregroundColor, roughness: 1, side: DoubleSide }))
      alignForegroundLighting(mesh.material, true)
      mesh.position.z = -depth
      this.terrain.add(mesh)
    }
    const surface = new Mesh(createGroundSurface(), new MeshStandardMaterial({ color: foregroundColor, roughness: 1, side: DoubleSide }))
    alignForegroundLighting(surface.material, true)
    surface.name = 'Parking surface'
    this.terrain.add(surface)
  }

  update(camera: Camera, delta: number, reducedMotion: boolean) {
    updateSunsetSky(this.sky, camera, delta, reducedMotion)
    this.starMaterial.opacity = 0.65 + Math.max(0, Math.min(1, camera.pitch / 1.12)) * 0.2
    if (!reducedMotion) {
      this.lightTime += Math.min(delta, 0.05)
      this.lightEvents.update(this.lightTime)
    }
  }

  dispose() {
    this.sky.uniforms.cloudMap.value.dispose()
  }
}
