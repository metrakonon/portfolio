import {
  BufferGeometry, Color, Float32BufferAttribute, Group, Mesh, MirroredRepeatWrapping,
  MeshBasicMaterial, PlaneGeometry, Points, Texture,
} from 'three'
import { noise } from './hillGeometry'
import { hazeColor, settlementGlowColor, skyFillColor, sunColor } from './scenePalette'
import { backdropWidth, clearsForeground, getValleyPosition, imageDepth, imageHeight, imageTop, imageWidth, liftValleyLight, valleyRoads } from './valleyLayout'
import { createValleyLightMaterial } from './valleyLightMaterial'
import { createSettlementGlow } from './settlementGlow'
import { sunPosition } from './sceneLighting'

function createVillageLights() {
  const positions: number[] = []
  const sizes: number[] = []
  const colors: number[] = []
  const brightnesses: number[] = []
  const yellow = new Color('#ffe3a0')
  const orange = new Color('#ff9b48')
  const red = new Color('#ff3828')
  const addLight = (u: number, v: number, seed: number, road = false, sizeScale = 1) => {
    if (noise(seed + 15000) < 0.15) return
    const position = getValleyPosition(u, v)
    const valleyPosition = (imageTop - position.y) / imageHeight
    if (road) liftValleyLight(position)
    if (!clearsForeground(position)) return
    positions.push(position.x, position.y, position.z)
    const proximity = Math.max(0, Math.min(1, (valleyPosition - 0.25) / 0.10))
    const perspectiveScale = 0.4 + Math.max(0, Math.min(1, (valleyPosition - 0.20) / 0.09)) * 0.6
    const sizeVariation = Math.pow(noise(seed + 3600), 3)
    const brightLight = noise(seed + 17000) > 0.96
    sizes.push((2.6 + sizeVariation * 3 + (road ? 0.2 : 0)) * perspectiveScale * (brightLight ? 1.35 : 1) * sizeScale)
    const warmth = noise(seed + 4500)
    const color = warmth < 0.78
      ? yellow.clone().lerp(orange, warmth / 0.78)
      : red.clone().lerp(orange, (warmth - 0.78) / 0.22 * 0.3)
    colors.push(color.r, color.g, color.b)
    brightnesses.push((0.85 + noise(seed + 6300) * 0.65) * (0.8 + proximity * 0.2) * (brightLight ? 1.8 : 1))
  }
  const neighborhoods = [
    { u: 0.265, v: 0.325, columns: 10, rows: 7, spacing: 0.008, slope: -0.12, density: 0.95 },
    { u: 0.205, v: 0.335, columns: 10, rows: 6, spacing: 0.008, slope: -0.15, density: 0.9 },
    { u: 0.14, v: 0.35, columns: 8, rows: 5, spacing: 0.009, slope: -0.15, density: 0.85 },
    { u: 0.095, v: 0.355, columns: 6, rows: 4, spacing: 0.008, slope: -0.12, density: 0.7 },
    { u: 0.31, v: 0.325, columns: 8, rows: 5, spacing: 0.007, slope: -0.25, density: 0.85 },
    { u: 0.35, v: 0.31, columns: 6, rows: 4, spacing: 0.006, slope: -0.2, density: 0.75 },
    { u: 0.23, v: 0.365, columns: 8, rows: 5, spacing: 0.007, slope: -0.12, density: 0.8 },
    { u: 0.29, v: 0.35, columns: 7, rows: 4, spacing: 0.007, slope: -0.2, density: 0.8 },
    { u: 0.622, v: 0.318, columns: 5, rows: 4, spacing: 0.0045, slope: 0.16, density: 0.9, sizeScale: 0.75 },
    { u: 0.638, v: 0.324, columns: 3, rows: 3, spacing: 0.005, slope: 0.2, density: 0.75, sizeScale: 0.75 },
    { u: 0.608, v: 0.313, columns: 3, rows: 2, spacing: 0.0045, slope: 0.16, density: 0.65, sizeScale: 0.75 },
    { u: 0.072, v: 0.36, columns: 6, rows: 4, spacing: 0.007, slope: -0.12, density: 0.7 },
    { u: 0.025, v: 0.35, columns: 7, rows: 5, spacing: 0.008, slope: -0.1, density: 0.8 },
    { u: -0.03, v: 0.35, columns: 8, rows: 5, spacing: 0.008, slope: 0.1, density: 0.85 },
    { u: -0.085, v: 0.36, columns: 8, rows: 5, spacing: 0.008, slope: -0.1, density: 0.8 },
    { u: -0.14, v: 0.345, columns: 7, rows: 4, spacing: 0.008, slope: 0.12, density: 0.75 },
    { u: -0.19, v: 0.355, columns: 6, rows: 4, spacing: 0.008, slope: -0.1, density: 0.7 },
  ]
  for (const [neighborhoodIndex, neighborhood] of neighborhoods.entries()) {
    for (let row = 0; row < neighborhood.rows; row++) {
      const rowProgress = row / (neighborhood.rows - 1)
      const corePerspective = neighborhoodIndex === 0 ? 0.7 + rowProgress * 0.3 : 1
      const projectedRow = neighborhoodIndex === 0 ? Math.pow(rowProgress, 1.35) * (neighborhood.rows - 1) : row
      for (let column = 0; column < neighborhood.columns; column++) {
        const blockSeed = 30000 + neighborhoodIndex * 3000 + (row * neighborhood.columns + column) * 10
        const blockX = column - (neighborhood.columns - 1) / 2
        const blockY = projectedRow - (neighborhood.rows - 1) / 2
        const edgeDistance = Math.hypot(blockX / (neighborhood.columns * 0.5), blockY / (neighborhood.rows * 0.5))
        const blockDensity = neighborhood.density * Math.max(0.15, 1 - Math.pow(edgeDistance, 3) * 0.65)
        if (noise(blockSeed + 600) > blockDensity) continue
        for (let house = 0; house < 8; house++) {
          const seed = blockSeed + house
          if (noise(seed + 700) > neighborhood.density) continue
          const alongStreet = (house % 4 + 0.5) / 4 - 0.5
          const streetSide = house < 4 ? -0.32 : 0.32
          const crossStreet = noise(blockSeed + 800) > 0.65
          const streetBend = Math.sin(rowProgress * Math.PI) * 0.45
          const localX = (blockX + streetBend + (crossStreet ? streetSide : alongStreet)) * neighborhood.spacing * corePerspective
          const localY = (blockY + (crossStreet ? alongStreet : streetSide) * corePerspective) * neighborhood.spacing * 0.48
          const u = neighborhood.u + localX + (noise(seed + 900) - 0.5) * 0.0012
          const v = neighborhood.v + localY + localX * neighborhood.slope + (noise(seed + 1000) - 0.5) * 0.0006
          addLight(u, v, seed, false, corePerspective * (neighborhood.sizeScale ?? 1))
        }
      }
    }
  }
  const settlementLightCount = positions.length / 3
  for (const [group, [u, v]] of [[0.46, 0.34], [0.505, 0.355], [0.55, 0.335]].entries()) {
    for (let index = 0; index < 10; index++) {
      const seed = 83000 + group * 20 + index
      addLight(u + (noise(seed + 100) - 0.5) * 0.018, v + (noise(seed + 200) - 0.5) * 0.008, seed)
    }
  }
  for (let index = 0; index < 20; index++) {
    const seed = 84000 + index
    addLight(0.455 + noise(seed + 100) * 0.11, 0.325 + noise(seed + 200) * 0.055, seed)
  }
  for (let index = 0; index < 110; index++) {
    const progress = noise(index + 12000)
    const u = 0.38 + progress * 0.37
    const v = 0.33 + Math.sin(progress * Math.PI) * 0.035 + (noise(index + 13000) - 0.5) * 0.022
    if (noise(index + 14000) < 0.3) continue
    addLight(u, v, index + 10000)
  }
  for (let index = 0; index < 90; index++) {
    const u = 0.1 + noise(index + 16000) * 0.71
    const v = u < 0.4
      ? 0.36 + Math.sin(u * 15) * 0.012 + (noise(index + 17000) - 0.5) * 0.035
      : 0.365 + Math.sin(u * 15) * 0.025 + (noise(index + 17000) - 0.5) * 0.02
    addLight(u, v, index + 11000)
  }
  for (let index = 0; index < 14; index++) {
    addLight(0.81 + noise(index + 24000) * 0.14, 0.3 + noise(index + 25000) * 0.055, index + 80000)
  }
  for (let index = 0; index < 32; index++) {
    const seed = 85000 + index
    addLight(0.96 + noise(seed + 100) * 0.25, 0.3 + noise(seed + 200) * 0.065, seed)
  }
  const smallSettlements = [[0.415, 0.325], [0.49, 0.375], [0.57, 0.35], [0.64, 0.365], [0.735, 0.32]]
  for (const [group, [u, v]] of smallSettlements.entries()) {
    for (let index = 0; index < 5; index++) {
      const seed = 70000 + group * 10 + index
      addLight(u + (noise(seed + 100) - 0.5) * 0.012, v + (noise(seed + 200) - 0.5) * 0.005, seed)
    }
  }
  for (const [group, [u, v]] of [[0.835, 0.315], [0.925, 0.33], [1.04, 0.32], [1.15, 0.35]].entries()) {
    for (let index = 0; index < 4; index++) {
      const seed = 81000 + group * 10 + index
      addLight(u + (noise(seed + 100) - 0.5) * 0.009, v + (noise(seed + 200) - 0.5) * 0.004, seed)
    }
  }
  for (const [roadIndex, road] of valleyRoads.entries()) {
    for (let index = 0; index < 90; index++) {
      const roadSeed = 20000 + roadIndex * 100 + index
      const t = (index + noise(roadSeed + 800)) / 90
      if (noise(roadSeed + 1600) < 0.45 || Math.sin(t * 24 + roadIndex * 2) > 0.8) continue
      const startWeight = (1 - t) * (1 - t)
      const controlWeight = 2 * (1 - t) * t
      const endWeight = t * t
      const u = startWeight * road.start[0] + controlWeight * road.control[0] + endWeight * road.end[0]
      const v = startWeight * road.start[1] + controlWeight * road.control[1] + endWeight * road.end[1]
      addLight(u, v + (noise(roadSeed + 2400) - 0.5) * 0.0015, roadSeed, true)
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('lightSize', new Float32BufferAttribute(sizes, 1))
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
  geometry.setAttribute('brightness', new Float32BufferAttribute(brightnesses, 1))
  const lights = new Points(geometry, createValleyLightMaterial())
  lights.name = 'Valley lights'
  lights.renderOrder = -99
  return { lights, settlementLightCount }
}

export function createMountainValley(texture = new Texture()) {
  const group = new Group()
  group.name = 'Mountain valley'
  texture.wrapS = MirroredRepeatWrapping
  if (texture.image) texture.needsUpdate = true
  const { lights, settlementLightCount } = createVillageLights()
  const glowMap = createSettlementGlow(lights.geometry, settlementLightCount)
  const material = new MeshBasicMaterial({
    map: texture,
    transparent: true,
    alphaTest: 0.01,
    depthWrite: false,
  })
  material.addEventListener('dispose', () => glowMap.dispose())
  material.onBeforeCompile = shader => {
    shader.uniforms.hazeColor = { value: new Color(hazeColor) }
    shader.uniforms.shadowTint = { value: new Color(skyFillColor) }
    shader.uniforms.glowColor = { value: new Color(settlementGlowColor) }
    shader.uniforms.settlementGlowMap = { value: glowMap }
    shader.uniforms.sunTint = { value: new Color(sunColor) }
    shader.uniforms.sunColumn = { value: sunPosition.x / imageWidth + 0.5 }
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `
      #include <common>
      uniform vec3 hazeColor;
      uniform vec3 shadowTint;
      uniform vec3 glowColor;
      uniform sampler2D settlementGlowMap;
      uniform vec3 sunTint;
      uniform float sunColumn;
    `).replace('#include <map_fragment>', `
      #include <map_fragment>
      #ifdef USE_MAP
        float luminance = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
        vec3 surface = mix(vec3(luminance), diffuseColor.rgb, 0.4);
        surface *= shadowTint * 0.45;
        float distanceHaze = smoothstep(0.4, 0.9, vMapUv.y);
        vec2 glowUv = vec2((vMapUv.x - 0.5) * ${(imageWidth / backdropWidth).toFixed(8)} + 0.5, vMapUv.y);
        vec2 density = texture2D(settlementGlowMap, glowUv).rg;
        float settlementSpill = density.r * 0.0175 + density.g * 0.077;
        float originalAlpha = diffuseColor.a;
        float ridgeHaze = 0.0;
        for (int sampleIndex = 1; sampleIndex <= 6; sampleIndex++) {
          float offset = float(sampleIndex) * 0.004;
          float below = texture2D(map, vMapUv - vec2(0.0, offset)).a;
          float above = texture2D(map, vMapUv + vec2(0.0, offset)).a;
          float left = texture2D(map, vMapUv + vec2(-0.003, -offset)).a;
          float right = texture2D(map, vMapUv + vec2(0.003, offset)).a;
          ridgeHaze += max(0.0, (below + left - above - right) * 0.5) * (7.0 - float(sampleIndex)) / 21.0;
        }
        float sunDistance = vMapUv.x - sunColumn;
        float ridgeWarmth = exp(-sunDistance * sunDistance / 0.018);
        vec3 ridgeColor = mix(hazeColor * 0.65, sunTint * 0.7, ridgeWarmth * 0.75);
        float hazeOpacity = ridgeHaze * (0.22 + ridgeWarmth * 0.28);
        float combinedAlpha = originalAlpha + hazeOpacity * (1.0 - originalAlpha);
        float ridgeBlend = hazeOpacity / max(combinedAlpha, 0.001);
        float ridgeLow = 0.0;
        float ridgeHigh = 1.0;
        for (int ridgeStep = 0; ridgeStep < 8; ridgeStep++) {
          float ridgeMiddle = (ridgeLow + ridgeHigh) * 0.5;
          float ridgeAlpha = texture2D(map, vec2(sunColumn, ridgeMiddle)).a;
          if (ridgeAlpha > 0.5) ridgeLow = ridgeMiddle;
          else ridgeHigh = ridgeMiddle;
        }
        float sunRidge = (ridgeLow + ridgeHigh) * 0.5;
        float valleyDepth = max(0.0, sunRidge - vMapUv.y);
        float pathCenter = sunColumn - valleyDepth * 0.34;
        float pathWidth = 0.023 + valleyDepth * 0.4;
        float pathDistance = (vMapUv.x - pathCenter) / pathWidth;
        float pathVariation = 0.85 + sin(vMapUv.x * 53.0 + vMapUv.y * 39.0) * 0.1
          + sin(vMapUv.x * 127.0 - vMapUv.y * 71.0) * 0.05;
        float sunlightPath = exp(-pathDistance * pathDistance * 1.7) * pathVariation;
        sunlightPath *= (1.0 - smoothstep(sunRidge - 0.035, sunRidge + 0.015, vMapUv.y)) * exp(-valleyDepth * 4.0);
        vec3 valleyColor = mix(surface, hazeColor * 0.6, distanceHaze * 0.12);
        valleyColor += sunTint * sunlightPath * (0.035 + luminance * 0.38);
        valleyColor += glowColor * settlementSpill;
        diffuseColor.rgb = mix(valleyColor, ridgeColor, ridgeBlend);
        diffuseColor.a = combinedAlpha;
      #endif
    `)
  }
  material.customProgramCacheKey = () => 'valley-atmosphere-sun-path'
  const geometry = new PlaneGeometry(backdropWidth, imageHeight)
  const uv = geometry.getAttribute('uv')
  for (let index = 0; index < uv.count; index++) uv.setX(index, (uv.getX(index) - 0.5) * 3 + 0.5)
  const backdrop = new Mesh(geometry, material)
  backdrop.name = 'Mountain image'
  backdrop.position.set(0, imageTop - imageHeight / 2, -imageDepth)
  backdrop.renderOrder = -100
  group.add(backdrop, lights)
  return group
}
