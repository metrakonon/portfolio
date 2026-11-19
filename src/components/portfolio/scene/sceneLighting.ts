import { DirectionalLight, Group, HemisphereLight, Vector3 } from 'three'
import { moonColor, shadowColor, skyFillColor, sunColor } from './scenePalette'
import { imageVerticalOffset } from './valleyLayout'

export const sunAnchor = { x: 1030, y: 598 - imageVerticalOffset }
export const sunDepth = 100
export const sunPosition = new Vector3((sunAnchor.x - 800) / 900 * sunDepth, (520 - sunAnchor.y) / 900 * sunDepth, -sunDepth)
export const moonPosition = new Vector3(17, 24, -sunDepth)

export function createSceneLighting() {
  const lights = new Group()
  lights.name = 'Scene lighting'
  const fill = new HemisphereLight(skyFillColor, shadowColor, 0.4)
  fill.name = 'Sky fill'
  const sun = new DirectionalLight(sunColor, 2.4)
  sun.name = 'Sun light'
  sun.position.copy(sunPosition)
  const moon = new DirectionalLight(moonColor, 0)
  moon.name = 'Moon light'
  moon.position.copy(moonPosition)
  lights.add(fill, sun, moon)
  return {
    lights,
    update(night: number) {
      fill.intensity = 0.4 - night * 0.12
      sun.intensity = 2.4 * (1 - night)
      moon.intensity = 0.75 * night
    },
  }
}
