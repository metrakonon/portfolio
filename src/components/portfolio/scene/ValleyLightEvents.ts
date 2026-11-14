import { BufferGeometry, Color, DynamicDrawUsage, Float32BufferAttribute, NormalBlending, Points, Vector3 } from 'three'
import { noise } from './hillGeometry'
import { clearsForeground, getRoadPosition, getValleyPosition, imageHeight, imageTop, liftValleyLight, tunnelRailIndices, tunnelRoadIndices, valleyRoads } from './valleyLayout'
import { createValleyLightMaterial } from './valleyLightMaterial'

export const ridgeLightCount = 16
export const mountainRidgeLightCount = 24

type LightEvent = {
  kind: 'beacon' | 'brake' | 'signal' | 'vehicle' | 'train' | 'crossing' | 'ridge' | 'window'
  seed: number
  interval: number
  duration: number
  count: number
  road: number
  location: Vector3 | undefined
}

export class ValleyLightEvents {
  readonly points: Points<BufferGeometry, ReturnType<typeof createValleyLightMaterial>>
  private events: LightEvent[] = []
  private position = new Vector3()
  private red = new Color('#ff3828')
  private amber = new Color('#ffb347')
  private white = new Color('#fff0d1')

  constructor() {
    const beacons = [[0.505, 0.284], [0.54, 0.286], [0.575, 0.288], [0.61, 0.289], [0.645, 0.291]]
    beacons.forEach(([u, v], index) => this.events.push({
      kind: 'beacon', seed: 90000 + index, interval: 3.5 + noise(index + 24000) * 1.5,
      duration: 0.12, count: 1, road: 0, location: getValleyPosition(u, v),
    }))
    for (const road of [0, 1, 3]) {
      this.events.push({ kind: 'brake', seed: 91000 + road, interval: 14 + road * 3, duration: 0.8, count: 2, road, location: undefined })
      this.events.push({ kind: 'signal', seed: 92000 + road, interval: 18 + road * 2, duration: 3, count: 1, road, location: undefined })
    }
    for (let road = 0; road < valleyRoads.length; road++) {
      if (tunnelRailIndices.includes(road)) continue
      this.events.push({ kind: 'vehicle', seed: 93000 + road, interval: 18 + road * 3, duration: 6 + road * 0.5, count: 2, road, location: undefined })
    }
    this.events.push({ kind: 'train', seed: 94000, interval: 34, duration: 12, count: 5, road: 1, location: undefined })
    this.events.push({ kind: 'train', seed: 94001, interval: 41, duration: 10, count: 4, road: 4, location: undefined })
    tunnelRailIndices.forEach((road, index) => {
      this.events.push({ kind: 'train', seed: 94002 + index, interval: 26 + index * 5, duration: 11 + index, count: 6, road, location: undefined })
    })
    const crossings = [[0.39, 0.309], [0.72, 0.305]]
    crossings.forEach(([u, v], index) => this.events.push({
      kind: 'crossing', seed: 95000 + index, interval: 27 + index * 10,
      duration: 3.2, count: 2, road: 0, location: getValleyPosition(u, v),
    }))
    const centralSettlements = [[0.435, 0.315], [0.685, 0.306], [0.865, 0.317]]
    centralSettlements.forEach(([u, v], group) => {
      for (let index = 0; index < 6; index++) {
        const seed = 97000 + group * 10 + index
        this.events.push({
          kind: 'window', seed, interval: 4 + noise(seed + 300) * 2,
          duration: 2 + noise(seed + 400), count: 1, road: 0,
          location: getValleyPosition(u + (noise(seed + 100) - 0.5) * 0.024, v + (noise(seed + 200) - 0.5) * 0.009),
        })
      }
    })
    for (let index = 0; index < mountainRidgeLightCount; index++) {
      const progress = index / (mountainRidgeLightCount - 1)
      const seed = 98000 + index
      this.events.push({
        kind: 'ridge', seed, interval: 2.4 + noise(seed + 100) * 2,
        duration: 0.8 + noise(seed + 200) * 0.6, count: 1, road: 0,
        location: getValleyPosition(1 - progress * 0.46, 0.24),
      })
    }
    for (let index = 0; index < ridgeLightCount; index++) {
      const progress = index / (ridgeLightCount - 1)
      this.events.push({
        kind: 'ridge', seed: 96000 + index, interval: 1.8 + noise(index + 26000) * 1.2,
        duration: 1.2, count: 1, road: 0,
        location: getValleyPosition(0.51 + progress * 0.13, 0.281 + progress * 0.006),
      })
    }
    const count = this.events.reduce((total, event) => total + event.count, 0)
    const geometry = new BufferGeometry()
    for (const [name, size] of [['position', 3], ['color', 3], ['lightSize', 1], ['brightness', 1]] as const) {
      geometry.setAttribute(name, new Float32BufferAttribute(new Float32Array(count * size), size).setUsage(DynamicDrawUsage))
    }
    this.points = new Points(geometry, createValleyLightMaterial(NormalBlending))
    this.points.name = 'Valley light events'
    this.points.renderOrder = -98
    this.points.frustumCulled = false
    this.update(0)
  }

  update(time: number) {
    const positions = this.points.geometry.getAttribute('position')
    const colors = this.points.geometry.getAttribute('color')
    const sizes = this.points.geometry.getAttribute('lightSize')
    const brightnesses = this.points.geometry.getAttribute('brightness')
    let index = 0
    for (const event of this.events) {
      const elapsed = event.kind === 'crossing' ? time : time + noise(event.seed) * event.interval
      const cycle = Math.floor(elapsed / event.interval)
      const phase = elapsed % event.interval
      const duration = event.kind === 'brake' ? 0.45 + noise(event.seed + cycle * 131) * 0.6 : event.duration
      const start = event.kind === 'beacon' ? 0
        : event.kind === 'crossing' && cycle === 0 ? 4 + (event.seed - 95000) * 8
        : 0.5 + noise(event.seed + cycle * 197) * (event.interval - duration - 1)
      const age = phase - start
      const active = age >= 0 && age < duration
      for (let point = 0; point < event.count; point++, index++) {
        brightnesses.setX(index, 0)
        if (!active) continue
        const progress = age / duration
        let color = this.white
        let brightness = 1.8
        let size = 2.8
        if (event.kind === 'window') {
          this.position.copy(event.location!)
          color = event.seed % 3 ? this.amber : this.white
          size = 2.8 + noise(event.seed + 500) * 1.2
        } else if (event.kind === 'ridge') {
          this.position.copy(event.location!)
          color = this.red
          brightness = 2
          size = 4
        } else if (event.kind === 'beacon') {
          this.position.copy(event.location!)
          color = event.seed % 2 ? this.red : this.white
          brightness = 5
          size = 6
        } else if (event.kind === 'brake') {
          getRoadPosition(event.road, 0.65 + noise(event.seed + cycle * 131) * 0.2, this.position)
          this.position.x += (point - 0.5) * 0.12
          color = this.red
          brightness = 3.5
        } else if (event.kind === 'crossing') {
          if (Math.floor(age / 0.4) % 2 !== point) continue
          this.position.copy(event.location!)
          this.position.x += (point - 0.5) * 0.32
          color = this.red
          brightness = 3
          size = 5.5
        } else if (event.kind === 'signal') {
          getRoadPosition(event.road, 0.94, this.position)
          color = age < duration - 0.4 ? this.red : this.amber
          brightness = 2
        } else {
          const tunnelRoute = tunnelRoadIndices.includes(event.road) || tunnelRailIndices.includes(event.road)
          const routeProgress = event.kind === 'train'
            ? progress * (tunnelRoute ? 1 + (event.count - 1) * 0.018 : 1) - point * 0.018
            : !tunnelRoute && event.road % 2 ? 1 - progress : progress
          if (routeProgress < 0 || routeProgress > 1) continue
          getRoadPosition(event.road, tunnelRoute ? routeProgress : 0.05 + routeProgress * 0.9, this.position)
          if (event.kind === 'vehicle') {
            this.position.x += (point - 0.5) * 0.12
            color = event.road % 2 ? this.red : this.white
          } else size = 2.4
        }
        const valleyPosition = (imageTop - this.position.y) / imageHeight
        if (event.kind !== 'ridge' && event.kind !== 'window') liftValleyLight(this.position)
        if (!clearsForeground(this.position)) continue
        const perspectiveScale = 0.4 + Math.max(0, Math.min(1, (valleyPosition - 0.20) / 0.09)) * 0.6
        positions.setXYZ(index, this.position.x, this.position.y, this.position.z)
        colors.setXYZ(index, color.r, color.g, color.b)
        sizes.setX(index, size * perspectiveScale)
        brightnesses.setX(index, brightness)
      }
    }
    for (const attribute of [positions, colors, sizes, brightnesses]) attribute.needsUpdate = true
  }
}
