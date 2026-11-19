import {
  Color, DataTexture, LinearFilter, LinearMipmapLinearFilter, Matrix3, PerspectiveCamera, RepeatWrapping, RGBAFormat,
  ShaderMaterial, Vector2, Vector3,
} from 'three'
import { noise } from './hillGeometry'
import type { Camera } from './projection'
import { dawnRoseColor, hazeColor, horizonColor, moonColor, nightSkyColor, shadowColor, skyColor, skyMidColor, skyUpperColor, sunColor, sunCoreColor, zenithColor } from './scenePalette'
import { moonPosition, sunPosition } from './sceneLighting'
import { updateSceneCamera } from './sceneCamera'
import { getSceneFrame, getScenePitch } from './sceneFraming'
import { imageVerticalOffset } from './valleyLayout'

const skyCamera = new PerspectiveCamera()
const projectedSun = new Vector3()
const projectedMoon = new Vector3()

function createCloudTexture() {
  const width = 512
  const height = 256
  const pixels = new Uint8Array(width * height * 4)
  const grids = [4, 8, 16, 32, 64].map((size, octave) => ({
    size,
    values: Float32Array.from({ length: size * size }, (_, index) => noise(index + octave * 193 + 1100)),
  }))
  const sample = (u: number, v: number, grid: (typeof grids)[number]) => {
    const x = u * grid.size
    const y = v * grid.size
    const left = Math.floor(x)
    const top = Math.floor(y)
    const dx = x - left
    const dy = y - top
    const sx = dx * dx * (3 - 2 * dx)
    const sy = dy * dy * (3 - 2 * dy)
    const at = (column: number, row: number) => grid.values[(row % grid.size) * grid.size + column % grid.size]
    const upper = at(left, top) * (1 - sx) + at(left + 1, top) * sx
    const lower = at(left, top + 1) * (1 - sx) + at(left + 1, top + 1) * sx
    return upper * (1 - sy) + lower * sy
  }
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const index = (y * width + x) * 4
      const values = grids.map(grid => sample(x / width, y / height, grid))
      pixels[index] = Math.round((values[0] * 0.58 + values[1] * 0.28 + values[2] * 0.14) * 255)
      pixels[index + 1] = Math.round(values[2] * 255)
      pixels[index + 2] = Math.round((values[3] * 0.65 + values[4] * 0.35) * 255)
      pixels[index + 3] = 255
    }
  }
  const texture = new DataTexture(pixels, width, height, RGBAFormat)
  texture.wrapS = RepeatWrapping
  texture.wrapT = RepeatWrapping
  texture.magFilter = LinearFilter
  texture.minFilter = LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.needsUpdate = true
  return texture
}

export function createSunsetSky() {
  return new ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      cloudMap: { value: createCloudTexture() },
      cloudTime: { value: 0 },
      hazeColor: { value: new Color(hazeColor) },
      hazeSlope: { value: imageVerticalOffset / 900 },
      shadowColor: { value: new Color(shadowColor) },
      skyColor: { value: new Color(skyColor) },
      skyMidColor: { value: new Color(skyMidColor) },
      skyUpperColor: { value: new Color(skyUpperColor) },
      zenithColor: { value: new Color(zenithColor) },
      sunColor: { value: new Color(sunColor) },
      sunCoreColor: { value: new Color(sunCoreColor) },
      horizonColor: { value: new Color(horizonColor) },
      dawnRoseColor: { value: new Color(dawnRoseColor) },
      sunDirection: { value: sunPosition.clone().normalize() },
      viewRotation: { value: new Matrix3() },
      resolution: { value: new Vector2(1600, 1000) },
      sun: { value: new Vector3(0.64375, 0.492, 0.014) },
      moon: { value: new Vector3() },
      moonColor: { value: new Color(moonColor) },
      nightSkyColor: { value: new Color(nightSkyColor) },
      sceneNight: { value: 0 },
      sunVisibility: { value: 1 },
      frame: { value: new Vector3(0.5625, 0.9, 0.48) },
    },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 1.0, 1.0); }',
    fragmentShader: `
      varying vec2 vUv;
      uniform sampler2D cloudMap;
      uniform float cloudTime;
      uniform mat3 viewRotation;
      uniform vec2 resolution;
      uniform vec3 sun;
      uniform vec3 moon;
      uniform vec3 moonColor;
      uniform vec3 nightSkyColor;
      uniform float sceneNight;
      uniform float sunVisibility;
      uniform vec3 frame;
      uniform vec3 hazeColor;
      uniform float hazeSlope;
      uniform vec3 shadowColor;
      uniform vec3 skyColor;
      uniform vec3 skyMidColor;
      uniform vec3 skyUpperColor;
      uniform vec3 zenithColor;
      uniform vec3 sunColor;
      uniform vec3 sunCoreColor;
      uniform vec3 horizonColor;
      uniform vec3 dawnRoseColor;
      uniform vec3 sunDirection;

      float smokeDensity(vec2 uv) {
        vec2 flowUv = uv * 0.65 + vec2(cloudTime * 0.0007, -cloudTime * 0.0005);
        vec2 flow = texture2D(cloudMap, flowUv).rg - 0.5;
        vec2 curl = texture2D(cloudMap, uv * 0.9 + flow * 0.2 + vec2(0.37, 0.21)).rg - 0.5;
        vec2 smokeUv = uv + flow * 0.3 + curl * 0.18;
        float body = texture2D(cloudMap, smokeUv).r;
        float folds = texture2D(cloudMap, smokeUv * 1.8 + vec2(0.43, 0.26)).r;
        return smoothstep(0.3, 0.75, body * 0.75 + folds * 0.25);
      }

      void main() {
        vec3 ray = vec3((vUv.x - 0.5) / frame.x, (vUv.y - frame.z) / frame.y, -1.0);
        vec3 direction = normalize(viewRotation * ray);
        float elevation = max(direction.y, 0.0);
        vec3 color = mix(skyColor, zenithColor, smoothstep(0.0, 0.45, elevation));
        color = mix(color, zenithColor * 0.45, smoothstep(0.35, 1.0, elevation));
        vec3 blueGradient = mix(skyColor, skyMidColor, smoothstep(0.08, 0.35, elevation));
        blueGradient = mix(blueGradient, skyUpperColor, smoothstep(0.28, 0.65, elevation));
        blueGradient = mix(blueGradient, zenithColor, smoothstep(0.55, 1.0, elevation));
        color = mix(color, blueGradient, smoothstep(0.14, 0.28, elevation));
        color *= mix(1.0, 0.45, smoothstep(0.16, 0.36, elevation));
        float hazeElevation = direction.y - length(direction.xz) * hazeSlope;
        float dusk = exp(-max(hazeElevation, 0.0) * 18.0);
        color = mix(color, hazeColor, dusk * 0.45);
        vec2 horizonDirection = normalize(direction.xz);
        float horizonNoise = texture2D(cloudMap, horizonDirection * vec2(0.7, 0.3) + vec2(0.21, 0.43)).r;
        float dawnElevation = hazeElevation + 0.13 + (horizonNoise - 0.5) * 0.012;
        float sunAlignment = max(0.0, dot(horizonDirection, normalize(sunDirection.xz)));
        float warmFocus = pow(sunAlignment, 12.0);
        float layerSoftness = 0.9 + horizonNoise * 0.1;
        float coolLayer = exp(-pow(dawnElevation - 0.12, 2.0) * 50.0);
        float roseLayer = exp(-pow(dawnElevation - 0.055, 2.0) * 100.0);
        float amberLayer = exp(-dawnElevation * dawnElevation * 180.0);
        vec3 coolHaze = mix(hazeColor, skyColor, 0.45);
        vec3 amberColor = mix(horizonColor, sunColor, warmFocus * 0.25);
        color = mix(color, coolHaze, coolLayer * 0.18);
        color = mix(color, dawnRoseColor, roseLayer * layerSoftness * 0.32);
        color = mix(color, amberColor, amberLayer * layerSoftness * (0.5 + warmFocus * 0.12));
        vec3 nightGradient = nightSkyColor * mix(1.35, 0.55, smoothstep(0.0, 0.65, elevation));
        color = mix(color, nightGradient, sceneNight);

        vec2 sunOffset = (vUv - sun.xy) * vec2(resolution.x / resolution.y, 1.0);
        float distanceToSun = length(sunOffset);
        float solarRadius = distanceToSun / max(sun.z, 0.00001);
        float visibleSun = sunVisibility * (1.0 - sceneNight);
        color += sunColor * (exp(-solarRadius * solarRadius / 8.0) * 0.06 + exp(-solarRadius * solarRadius / 200.0) * 0.035) * visibleSun;
        float edgeWidth = max(fwidth(solarRadius) * 0.75, 0.025);
        float disc = 1.0 - smoothstep(1.0 - edgeWidth, 1.0 + edgeWidth, solarRadius);
        color += sunCoreColor * exp(-solarRadius * solarRadius / 1.8) * 0.22 * visibleSun;
        color = mix(color, sunCoreColor * 2.6, disc * visibleSun);

        vec2 moonOffset = (vUv - moon.xy) * vec2(resolution.x / resolution.y, 1.0) / max(moon.z, 0.00001);
        float lunarRadius = length(moonOffset);
        float lunarEdge = max(fwidth(lunarRadius) * 0.75, 0.025);
        float lunarDisc = 1.0 - smoothstep(1.0 - lunarEdge, 1.0 + lunarEdge, lunarRadius);
        float lunarShading = 1.0 - 0.22 * exp(-dot(moonOffset + vec2(0.24, -0.12), moonOffset + vec2(0.24, -0.12)) * 5.0);
        color += moonColor * exp(-lunarRadius * lunarRadius / 18.0) * 0.045 * sceneNight;
        color = mix(color, moonColor * lunarShading * 1.45, lunarDisc * sceneNight);

        vec2 skyDome = direction.xz / (1.0 + elevation);
        vec2 nearUv = skyDome * vec2(0.85, 1.35) + vec2(0.23 + cloudTime * 0.004, 0.41 + cloudTime * 0.0003);
        vec2 farUv = skyDome * vec2(0.55, 1.7) + vec2(0.61 + cloudTime * 0.002, 0.27 - cloudTime * 0.00012);
        float nearSmoke = smokeDensity(nearUv);
        float farSmoke = smokeDensity(farUv);
        float smokeVisibility = smoothstep(0.14, 0.27, elevation);
        vec3 distantSmokeColor = mix(skyUpperColor, hazeColor, 0.16) * 0.65;
        vec3 nearSmokeColor = mix(shadowColor, skyMidColor, 0.35) * 0.6;
        float horizonTint = warmFocus * (1.0 - smoothstep(0.2, 0.5, elevation));
        nearSmokeColor = mix(nearSmokeColor, dawnRoseColor * 0.35, horizonTint * 0.15);
        color = mix(color, mix(distantSmokeColor, nightSkyColor, sceneNight), farSmoke * smokeVisibility * 0.24);
        color = mix(color, mix(nearSmokeColor, nightSkyColor * 0.7, sceneNight), nearSmoke * smokeVisibility * 0.38);
        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
}

export function updateSunsetSky(material: ShaderMaterial, camera: Camera, delta: number, reducedMotion: boolean) {
  const frame = getSceneFrame(camera.width, camera.height)
  const pitch = getScenePitch(camera.pitch, camera.width, camera.height)
  updateSceneCamera(skyCamera, camera)
  material.uniforms.viewRotation.value.setFromMatrix4(skyCamera.matrixWorld)
  material.uniforms.frame.value.set(frame.focal / camera.width, frame.focal / camera.height, 1 - frame.originY / camera.height)
  material.uniforms.resolution.value.set(camera.width, camera.height)
  const center = projectedSun.copy(sunPosition).project(skyCamera)
  material.uniforms.sun.value.set((center.x + 1) / 2, (center.y + 1) / 2, 14 * frame.scale / camera.height / Math.max(0.3, Math.cos(pitch)))
  const lunarCenter = projectedMoon.copy(moonPosition).project(skyCamera)
  material.uniforms.moon.value.set((lunarCenter.x + 1) / 2, (lunarCenter.y + 1) / 2, 12 * frame.scale / camera.height / Math.max(0.3, Math.cos(pitch)))
  material.uniforms.sceneNight.value = camera.night ?? 0
  material.uniforms.sunVisibility.value = (camera.night ?? 0) > 0 ? 0 : camera.sunVisibility ?? 1
  if (!reducedMotion) material.uniforms.cloudTime.value += Math.min(delta, 0.05)
}
