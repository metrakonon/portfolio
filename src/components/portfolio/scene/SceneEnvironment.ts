import {
  DoubleSide, Group, Mesh, MeshStandardMaterial,
  PlaneGeometry, Shape, ShapeGeometry, Texture,
} from 'three'
import { hillDetails, hillShape } from './hillGeometry'
import type { Camera } from './projection'
import { foregroundColor } from './scenePalette'
import { createSunsetSky, updateSunsetSky } from './sunsetSky'
import { createMountainValley } from './mountainValley'
import { createSceneLighting } from './sceneLighting'
import { ValleyLightEvents } from './ValleyLightEvents'
import { SkyLightEvents } from './SkyLightEvents'
import { createStarField } from './starField'
import { createGroundSurface } from './foregroundGround'
import { alignForegroundLighting } from './foregroundLighting'

export class SceneEnvironment {
  readonly group = new Group()
  readonly night = { value: 0 }
  private lighting = createSceneLighting()
  private sky = createSunsetSky()
  private terrain = new Group()
  private lightTime = 0
  private lightEvents = new ValleyLightEvents()
  private skyEvents = new SkyLightEvents()
  private stars = createStarField()

  constructor(valleyTexture?: Texture) {
    this.group.add(this.lighting.lights)
    const sky = new Mesh(new PlaneGeometry(2, 2), this.sky)
    sky.frustumCulled = false
    sky.renderOrder = -1000
    this.group.add(sky)

    this.group.add(this.stars)
    this.group.add(this.skyEvents.group)

    this.terrain.name = 'Foreground hill'
    this.group.add(this.terrain)
    this.createTerrain()
    this.group.add(createMountainValley(valleyTexture, this.night), this.lightEvents.points)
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
      alignForegroundLighting(mesh.material, true, this.night)
      mesh.position.z = -depth
      this.terrain.add(mesh)
    }
    const surface = new Mesh(createGroundSurface(), new MeshStandardMaterial({ color: foregroundColor, roughness: 1, side: DoubleSide }))
    alignForegroundLighting(surface.material, true, this.night)
    surface.name = 'Parking surface'
    this.terrain.add(surface)
  }

  update(camera: Camera, delta: number, reducedMotion: boolean) {
    this.night.value = camera.night ?? 0
    this.lighting.update(this.night.value)
    updateSunsetSky(this.sky, camera, delta, reducedMotion)
    this.skyEvents.update(camera, delta, reducedMotion)
    this.stars.material.uniforms.opacity.value = 0.65 + Math.max(0, Math.min(1, camera.pitch / 1.12)) * 0.2 + this.night.value * 0.15
    if (!reducedMotion) {
      this.lightTime += Math.min(delta, 0.05)
      this.lightEvents.update(this.lightTime)
    }
  }

  get hasActiveSkyEvent() {
    return this.skyEvents.active
  }

  dispose() {
    this.sky.uniforms.cloudMap.value.dispose()
  }
}
