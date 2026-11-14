import { AdditiveBlending, ShaderMaterial, type Blending } from 'three'

export function createValleyLightMaterial(blending: Blending = AdditiveBlending) {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending,
    vertexColors: true,
    vertexShader: `
      attribute float lightSize;
      attribute float brightness;
      varying vec3 lightColor;
      varying float lightBrightness;
      void main() {
        lightColor = color;
        lightBrightness = brightness;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = lightSize;
      }
    `,
    fragmentShader: `
      varying vec3 lightColor;
      varying float lightBrightness;
      void main() {
        float radius = length(gl_PointCoord - 0.5) * 2.0;
        if (radius > 1.0) discard;
        float core = exp(-radius * radius * 8.0);
        float halo = exp(-radius * radius * 5.2);
        float edge = 1.0 - smoothstep(0.65, 1.0, radius);
        float warmCore = smoothstep(0.08, 0.35, lightColor.g / max(lightColor.r, 0.001));
        vec3 color = mix(lightColor, vec3(1.0, 0.9, 0.72), core * 0.15 * warmCore);
        float opacity = (core + halo * 0.4) * edge * lightBrightness;
        gl_FragColor = vec4(color, opacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
}
