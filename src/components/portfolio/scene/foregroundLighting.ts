import { Color, MeshStandardMaterial } from 'three'
import { sunPosition } from './sceneLighting'
import { sunColor } from './scenePalette'
import { imageDepth, imageHeight, imageTop, imageWidth } from './valleyLayout'

export function alignForegroundLighting(material: MeshStandardMaterial, terrain = false, night = { value: 0 }, boostDayFill = terrain) {
  const compile = material.onBeforeCompile
  const cacheKey = material.customProgramCacheKey.bind(material)
  material.onBeforeCompile = (shader, renderer) => {
    compile.call(material, shader, renderer)
    shader.uniforms.foregroundSunColor = { value: new Color(sunColor) }
    shader.uniforms.foregroundSunDirection = { value: sunPosition.clone().normalize() }
    shader.uniforms.foregroundSunColumn = { value: sunPosition.x / imageWidth + 0.5 }
    shader.uniforms.dayFillBoost = { value: boostDayFill ? 0.5 : 0 }
    shader.uniforms.sceneNight = night
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `
      #include <common>
      varying vec3 foregroundWorldPosition;
    `).replace('#include <project_vertex>', `
      #include <project_vertex>
      foregroundWorldPosition = (modelMatrix * vec4(transformed, 1.0)).xyz;
    `)
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `
      #include <common>
      varying vec3 foregroundWorldPosition;
      uniform vec3 foregroundSunColor;
      uniform vec3 foregroundSunDirection;
      uniform float foregroundSunColumn;
      uniform float sceneNight;
      uniform float dayFillBoost;
    `).replace('#include <lights_fragment_end>', `
      #include <lights_fragment_end>
      ${terrain ? `
      float groundDepth = 1.0 - smoothstep(-5.5, -1.5, foregroundWorldPosition.z);
      vec3 groundSunDirection = normalize(mat3(viewMatrix) * foregroundSunDirection);
      float groundSunFacing = max(0.0, dot(normal, groundSunDirection));
      float groundExposure = mix(0.06, 0.28, groundDepth);
      reflectedLight.directDiffuse *= groundExposure;
      reflectedLight.directSpecular *= groundExposure;
      reflectedLight.indirectDiffuse *= mix(0.35, 0.85, groundDepth);
      reflectedLight.indirectDiffuse += foregroundSunColor * groundDepth * groundSunFacing * 0.0015 * (1.0 - sceneNight);
      ` : `
      float landscapeScale = ${imageDepth.toFixed(1)} / max(0.1, -foregroundWorldPosition.z);
      vec2 landscapeUv = vec2(
        0.5 + foregroundWorldPosition.x * landscapeScale / ${imageWidth.toFixed(1)},
        1.0 - (${imageTop.toFixed(1)} - foregroundWorldPosition.y * landscapeScale) / ${imageHeight.toFixed(3)}
      );
      float valleyDepth = max(0.0, 0.854 - landscapeUv.y);
      float pathCenter = foregroundSunColumn - valleyDepth * 0.34;
      float pathWidth = 0.023 + valleyDepth * 0.4;
      float pathDistance = (landscapeUv.x - pathCenter) / pathWidth;
      float sunlightPath = exp(-pathDistance * pathDistance * 1.7) * exp(-valleyDepth * 4.0);
      float directExposure = mix(0.22, 1.0, sunlightPath);
      reflectedLight.directDiffuse *= directExposure;
      reflectedLight.directSpecular *= directExposure;
      vec3 sunViewDirection = normalize(mat3(viewMatrix) * foregroundSunDirection);
      float sunFacing = smoothstep(-0.08, 0.35, dot(normal, sunViewDirection));
      float edgeLight = pow(1.0 - max(0.0, dot(normal, geometryViewDir)), 3.0);
      reflectedLight.indirectDiffuse += foregroundSunColor * sunlightPath * sunFacing
        * (diffuseColor.rgb * 0.18 + edgeLight * 0.008) * (1.0 - sceneNight);
      ${material.name.startsWith('Tree_') ? `
      float treeSunFacing = smoothstep(0.05, 0.65, dot(normal, sunViewDirection));
      reflectedLight.indirectDiffuse += foregroundSunColor * treeSunFacing
        * (diffuseColor.rgb * 0.18 + edgeLight * 0.004) * (1.0 - sceneNight);
      ` : ''}
      `}
      reflectedLight.indirectDiffuse *= 1.0 + dayFillBoost * (1.0 - sceneNight);
    `)
  }
  material.customProgramCacheKey = () => `${cacheKey()}-foreground-sun-path${terrain ? '-terrain' : ''}`
}
