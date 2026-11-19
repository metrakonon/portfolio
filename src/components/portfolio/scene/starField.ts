import { BufferGeometry, Color, Float32BufferAttribute, Points, ShaderMaterial } from 'three'
import { noise } from './hillGeometry'

export function createStarField() {
  const positions: number[] = []
  const sizes: number[] = []
  const brightnesses: number[] = []
  const colors: number[] = []
  const cool = new Color('#d6e5ff')
  const warm = new Color('#fff1d9')
  const color = new Color()
  for (let index = 0; index < 6000; index++) {
    const seed = 60000 + index * 7
    const elevation = 0.02 + noise(seed) * 0.98
    const angle = noise(seed + 1) * Math.PI * 2
    const density = 0.78 + Math.sin(angle * 3 + elevation * 7) * 0.18
    if (noise(seed + 2) > density) continue
    const horizontal = Math.sqrt(1 - elevation * elevation)
    positions.push(Math.cos(angle) * horizontal * 300, elevation * 300, Math.sin(angle) * horizontal * 300)
    const prominence = noise(seed + 3) ** 5
    sizes.push(1.3 + prominence * 2)
    brightnesses.push(0.3 + noise(seed + 4) * 0.35 + prominence * 0.6)
    color.copy(cool).lerp(warm, noise(seed + 5) ** 3)
    colors.push(color.r, color.g, color.b)
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('starSize', new Float32BufferAttribute(sizes, 1))
  geometry.setAttribute('brightness', new Float32BufferAttribute(brightnesses, 1))
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexColors: true,
    uniforms: { opacity: { value: 0.65 } },
    vertexShader: `
      attribute float starSize;
      attribute float brightness;
      varying vec3 starColor;
      varying float starBrightness;
      void main() {
        starColor = color;
        starBrightness = brightness;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = starSize;
      }
    `,
    fragmentShader: `
      uniform float opacity;
      varying vec3 starColor;
      varying float starBrightness;
      void main() {
        float radius = length(gl_PointCoord - 0.5) * 2.0;
        if (radius > 1.0) discard;
        float glow = exp(-radius * radius * 4.0) * (1.0 - smoothstep(0.6, 1.0, radius));
        gl_FragColor = vec4(starColor, glow * starBrightness * opacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
  const stars = new Points(geometry, material)
  stars.name = 'Stars'
  stars.renderOrder = -900
  return stars
}
