import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { Frustum, Matrix4, PerspectiveCamera, Raycaster, SkinnedMesh, Texture, Vector2, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith('./') && context.parentURL?.includes('/src/components/portfolio/scene/') && !specifier.endsWith('.ts')) specifier += '.ts'
    return nextResolve(specifier, context)
  },
})

const { project } = await import('../src/components/portfolio/scene/projection.ts')
const { updateSceneCamera } = await import('../src/components/portfolio/scene/sceneCamera.ts')
const { SceneModels } = await import('../src/components/portfolio/scene/SceneModels.ts')
const { foregroundColor } = await import('../src/components/portfolio/scene/scenePalette.ts')
const { getCameraPose } = await import('../src/components/portfolio/scene/cameraPath.ts')

async function loadScene(withTextures = false) {
  const bytes = await readFile(new URL('../public/scene/scene.glb', import.meta.url))
  const loader = new GLTFLoader()
  loader.register(() => ({ name: 'geometry-only-test', loadTexture: async () => withTextures ? new Texture() : null }))
  return loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '')
}

const bonePose = root => {
  root.updateMatrixWorld(true)
  const pose = []
  root.traverse(object => {
    if (object.type === 'Bone') pose.push(...object.matrixWorld.elements)
  })
  return pose
}

test('GPU and helper projections agree along the section camera path', () => {
  const gpu = new PerspectiveCamera()
  for (const [width, height] of [[375, 812], [1600, 1000], [2560, 1080]]) {
    for (const scroll of [0, 500, 1000, 2100, 3200]) {
      const state = { width, height, ...getCameraPose(scroll, { about: 1000, projects: 2100, contact: 3200 }), pointer: { x: 0, y: 0 } }
      updateSceneCamera(gpu, state)
      for (const point of [{ x: 150, y: 300 }, { x: 800, y: 520 }, { x: 1300, y: 650 }]) {
        const depth = 5
        const expected = project(point, depth, state)
        const ndc = new Vector3((point.x - 800) / 900 * depth, (520 - point.y) / 900 * depth, -depth).project(gpu)
        assert.ok(Math.abs((ndc.x + 1) * width / 2 - expected.x) < 0.00001)
        assert.ok(Math.abs((1 - ndc.y) * height / 2 - expected.y) < 0.00001)
      }
    }
  }
})

test('exported idle animation survives fitting, loops, and pauses for reduced motion', async () => {
  const gltf = await loadScene()
  const animation = gltf.animations.find(clip => clip.name === 'mixamo.com.002')
  assert.ok(animation)
  const models = new SceneModels(gltf)
  models.update(0.7, false)
  const first = bonePose(models.group)
  models.update(0.8, false)
  assert.notDeepEqual(bonePose(models.group), first)
  models.update(animation.duration - 0.8, false)
  const looped = bonePose(models.group)
  assert.ok(looped.every((value, index) => Math.abs(value - first[index]) < 0.0001))
  models.update(1, true)
  assert.deepEqual(bonePose(models.group), looped)
  models.dispose()
})

test('fitted GLB models clear the frame by About at desktop and mobile widths', async () => {
  const models = new SceneModels(await loadScene())
  const camera = new PerspectiveCamera()
  for (const [width, height] of [[375, 812], [768, 1024], [1600, 1000], [2560, 1080]]) {
    const state = { width, height, pitch: 0, yaw: 0, pointer: { x: 0, y: 0 } }
    const visible = () => {
      updateSceneCamera(camera, state)
      return models.isVisible(new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)))
    }
    assert.equal(visible(), true)
    let head
    models.group.traverse(object => {
      if (object.type === 'Bone' && object.name.endsWith('Head')) head = object
    })
    assert.ok(head)
    const headPosition = head.getWorldPosition(new Vector3()).project(camera)
    assert.ok(headPosition.x > -0.7 && headPosition.x < 1 && Math.abs(headPosition.y) < 1, 'The closer character remains inside the viewport')
    state.pitch = 1.12
    assert.equal(visible(), false)
  }
  models.dispose()
})


test('replacement car and character retain exported materials while the tree keeps its established appearance', async () => {
  const gltf = await loadScene(true)
  const originals = new Map()
  gltf.scene.traverse(object => {
    if (object.isMesh) originals.set(object.uuid, { material: object.material, geometry: object.geometry })
  })
  const models = new SceneModels(gltf)
  let characterMeshes = 0
  let carMeshes = 0
  let foliageFound = false
  let glassFound = false
  let paintedBodyFound = false
  models.group.traverse(object => {
    if (!object.isMesh) return
    const original = originals.get(object.uuid)
    assert.equal(object.geometry, original.geometry)
    const material = object.material
    if (material.name.startsWith('Tree_')) {
      assert.equal(material.color.getHexString(), foregroundColor.slice(1))
      assert.ok(material.isMeshStandardMaterial)
      assert.equal(material.metalness, 0)
      if (material.name === 'Tree_1Mat') {
        foliageFound = true
        assert.equal(material.map, original.material.map)
        assert.ok(material.alphaTest >= 0.23)
        assert.equal(material.customProgramCacheKey(), 'hillside-leaves-wind-foreground-sun-path')
      } else assert.equal(material.customProgramCacheKey(), 'hillside-trunk-wind-foreground-sun-path')
      return
    }
    assert.equal(material, original.material, 'New models keep their exported colors, textures and surface settings')
    if (object instanceof SkinnedMesh) {
      characterMeshes++
      assert.ok(material.map)
      assert.equal(object.frustumCulled, false)
    } else carMeshes++
    if (material.name === 'UCB_Lights_and_Glass_Transperent.001') {
      glassFound = true
      assert.ok(material.map)
      assert.equal(material.transparent, true)
      assert.ok(Math.abs(material.opacity - 0.7) < 0.00001)
    }
    if (material.name === 'Fairheaven_LT80_Bodymat.001') {
      paintedBodyFound = true
      assert.ok(material.color.r > material.color.g * 3)
    }
  })
  assert.ok(characterMeshes > 0 && carMeshes > 0)
  assert.ok(foliageFound && glassFound && paintedBodyFound)
  models.dispose()
})

test('shared sun lighting matches the sky source and leaves the foreground hill grounded', async () => {
  const { SceneEnvironment } = await import('../src/components/portfolio/scene/SceneEnvironment.ts')
  const { sunPosition } = await import('../src/components/portfolio/scene/sceneLighting.ts')
  const { sunColor, skyFillColor, shadowColor } = await import('../src/components/portfolio/scene/scenePalette.ts')
  const environment = new SceneEnvironment()
  const sun = environment.group.getObjectByName('Sun light')
  const fill = environment.group.getObjectByName('Sky fill')
  assert.ok(sun.isDirectionalLight)
  assert.deepEqual(sun.position.toArray(), sunPosition.toArray())
  assert.equal(sun.color.getHexString(), sunColor.slice(1))
  assert.equal(fill.color.getHexString(), skyFillColor.slice(1))
  assert.equal(fill.groundColor.getHexString(), shadowColor.slice(1))
  assert.ok(sun.intensity > fill.intensity)
  for (const hill of environment.group.getObjectByName('Foreground hill').children) assert.ok(hill.material.isMeshStandardMaterial)
  environment.dispose()
  environment.group.traverse(object => {
    object.geometry?.dispose()
    object.material?.dispose()
  })
})

test('Contact brings the moon into view and reversibly replaces sunlight', async () => {
  const { SceneEnvironment } = await import('../src/components/portfolio/scene/SceneEnvironment.ts')
  const { createSunsetSky, updateSunsetSky } = await import('../src/components/portfolio/scene/sunsetSky.ts')
  const environment = new SceneEnvironment()
  const sky = createSunsetSky()
  const sun = environment.group.getObjectByName('Sun light')
  const moon = environment.group.getObjectByName('Moon light')
  const fill = environment.group.getObjectByName('Sky fill')
  const anchors = { about: 1000, projects: 2100, contact: 3200 }
  const work = getCameraPose(anchors.projects, anchors)
  const contact = getCameraPose(anchors.contact, anchors)
  const midpoint = getCameraPose(2749, anchors)
  assert.ok(contact.pitch < work.pitch)
  assert.equal(getCameraPose(anchors.about, anchors).sunVisibility, 1)
  assert.equal(work.sunVisibility, 0)
  assert.equal(midpoint.sunVisibility, 0)
  assert.equal(work.night, 0)
  assert.ok(midpoint.night > 0 && midpoint.night < 1)
  assert.equal(contact.night, 1)
  assert.equal(getCameraPose(2749, anchors, true).night, 0)
  assert.equal(getCameraPose(anchors.contact, anchors, true).night, 1)

  for (const [width, height] of [[375, 812], [1600, 1000], [2560, 1080]]) {
    const camera = { width, height, ...contact, pointer: { x: 0, y: 0 } }
    updateSunsetSky(sky, camera, 0, false)
    const { x, y, z: radius } = sky.uniforms.moon.value
    assert.ok(x > radius && x < 1 - radius && y > radius && y < 1 - radius)
    assert.equal(sky.uniforms.sceneNight.value, 1)
    environment.update(camera, 0, true)
    assert.equal(sun.intensity, 0)
    assert.ok(moon.intensity > 0 && moon.intensity < 2.4)
    assert.ok(fill.intensity < 0.4)
    environment.update({ ...camera, ...work }, 0, true)
    assert.equal(sun.intensity, 2.4)
    assert.equal(moon.intensity, 0)
  }
  sky.uniforms.cloudMap.value.dispose()
  sky.dispose()
  environment.dispose()
  environment.group.traverse(object => {
    object.geometry?.dispose()
    object.material?.dispose()
  })
})

test('sun follows the scene camera while cloud motion pauses for reduced motion', async () => {
  const { createSunsetSky, updateSunsetSky } = await import('../src/components/portfolio/scene/sunsetSky.ts')
  const sky = createSunsetSky()
  for (const [width, height] of [[375, 812], [1600, 1000], [2560, 1080]]) {
    const camera = { width, height, pitch: 0, yaw: 0, pointer: { x: 0, y: 0 } }
    updateSunsetSky(sky, camera, 1 / 60, false)
    const { sunPosition } = await import('../src/components/portfolio/scene/sceneLighting.ts')
    const gpu = new PerspectiveCamera()
    updateSceneCamera(gpu, camera)
    const expectedSun = sunPosition.clone().project(gpu)
    assert.ok(Math.abs(sky.uniforms.sun.value.x - (expectedSun.x + 1) / 2) < 0.00001)
    assert.ok(Math.abs(sky.uniforms.sun.value.y - (expectedSun.y + 1) / 2) < 0.00001)
    const time = sky.uniforms.cloudTime.value
    assert.ok(time > 0)
    camera.pitch = 1.12
    updateSunsetSky(sky, camera, 1, true)
    assert.ok(sky.uniforms.sun.value.y < 0, 'Sun leaves view as camera looks up')
    assert.equal(sky.uniforms.cloudTime.value, time)
    updateSunsetSky(sky, camera, 1 / 60, false)
    assert.ok(sky.uniforms.cloudTime.value > time)
  }
  sky.uniforms.cloudMap.value.dispose()
  sky.dispose()
})

test('image valley lights stay over the valley floor and behind the foreground hill', async () => {
  const { createMountainValley } = await import('../src/components/portfolio/scene/mountainValley.ts')
  const { getHillHeight } = await import('../src/components/portfolio/scene/hillGeometry.ts')
  const texture = new Texture()
  const valley = createMountainValley(texture)
  const lights = valley.getObjectByName('Valley lights')
  const backdrop = valley.getObjectByName('Mountain image')
  assert.equal(backdrop.material.map, texture)
  assert.equal(backdrop.material.transparent, true)
  assert.equal(backdrop.material.depthWrite, false)
  assert.ok(backdrop.renderOrder < lights.renderOrder)
  const positions = lights.geometry.getAttribute('position')
  assert.ok(positions.count > 800)
  const camera = new PerspectiveCamera()
  const imageTop = backdrop.position.y + backdrop.geometry.parameters.height / 2
  const anchors = []
  for (let index = 0; index < positions.count; index++) {
    const point = new Vector3().fromBufferAttribute(positions, index)
    const u = point.x / backdrop.geometry.parameters.width + 0.5
    const v = (imageTop - point.y) / backdrop.geometry.parameters.height
    assert.ok(u > 0 && u < 1)
    const lightOffset = 50 / 900 * 100 / backdrop.geometry.parameters.height
    const lift = 60 / 900 * 100 / backdrop.geometry.parameters.height
    assert.ok(v > 0.25 - 60 / 1440 + lightOffset - lift && v < 0.49 - 60 / 1440 + lightOffset, 'Lights cover the valley with the center and right lifted toward the mountains')
    assert.equal(point.z, backdrop.position.z)
    const designX = 800 + point.x / -point.z * 900
    const designY = 520 - point.y / -point.z * 900
    assert.ok(designY < getHillHeight(designX) - 20, 'Lights clear the foreground hill')
    if (index % 100 === 0) anchors.push(point)
  }
  for (const [width, height] of [[375, 812], [1600, 1000], [2560, 1080]]) {
    for (const pitch of [0, 0.5, 1.12]) {
      updateSceneCamera(camera, { width, height, pitch, yaw: 0.16, pointer: { x: 0.5, y: -0.5 } })
      for (const point of anchors) {
        const light = point.clone().project(camera)
        const image = point.clone().setZ(backdrop.position.z).project(camera)
        assert.ok(light.distanceTo(image) < 0.002, 'Lights remain aligned with the image during camera movement')
      }
    }
  }
  texture.dispose()
  valley.traverse(object => {
    object.geometry?.dispose()
    object.material?.dispose()
  })
})


test('valley backdrop covers wide viewports while preserving the original image coordinates', async () => {
  const { createMountainValley } = await import('../src/components/portfolio/scene/mountainValley.ts')
  const { imageWidth, imageHeight, imageTop, imageDepth } = await import('../src/components/portfolio/scene/valleyLayout.ts')
  const valley = createMountainValley()
  const backdrop = valley.getObjectByName('Mountain image')
  const camera = new PerspectiveCamera()
  const raycaster = new Raycaster()
  valley.updateMatrixWorld(true)
  assert.equal(backdrop.geometry.parameters.height, imageHeight)
  for (const [width, height] of [[375, 812], [1600, 1000], [2160, 900], [2560, 1080], [3440, 1440], [3840, 1080]]) {
    for (const yaw of [-0.16, 0, 0.16]) {
      updateSceneCamera(camera, { width, height, pitch: 0, yaw, pointer: { x: 1, y: 0 } })
      const center = new Vector3(0, -20, -imageDepth).project(camera)
      for (const edge of [-1, 1]) {
        raycaster.setFromCamera(new Vector2(edge, center.y), camera)
        assert.ok(raycaster.intersectObject(backdrop).length > 0, `The valley covers both screen edges at ${width}px`)
      }
    }
  }
  updateSceneCamera(camera, { width: 1600, height: 1000, pitch: 0, yaw: 0, pointer: { x: 0, y: 0 } })
  for (const u of [0, 0.17, 0.315, 0.565, 0.9, 1]) {
    const point = new Vector3((u - 0.5) * imageWidth, imageTop - imageHeight * 0.3, -imageDepth).project(camera)
    raycaster.setFromCamera(new Vector2(point.x, point.y), camera)
    const hit = raycaster.intersectObject(backdrop)[0]
    assert.ok(hit)
    assert.ok(Math.abs(hit.uv.x - u) < 0.00001, 'The original image and settlement lights retain their alignment')
    assert.ok(Math.abs(hit.uv.y - 0.7) < 0.00001)
  }
  valley.traverse(object => {
    object.geometry?.dispose()
    object.material?.map?.dispose()
    object.material?.dispose()
  })
})

test('lifting lower valley lights preserves upper lights and stops below the mountains', async () => {
  const { getValleyPosition, liftValleyLight } = await import('../src/components/portfolio/scene/valleyLayout.ts')
  for (const u of [0.2, 0.45, 0.65, 1.1]) {
    const upper = getValleyPosition(u, 0.28)
    const originalUpper = upper.clone()
    liftValleyLight(upper)
    assert.deepEqual(upper, originalUpper, 'Lights already near the mountains keep their previous position')
    const lower = getValleyPosition(u, 0.36)
    const originalLower = lower.clone()
    liftValleyLight(lower)
    assert.ok(lower.y <= getValleyPosition(u, 0.31).y, 'Lower lights stop at the valley ceiling')
    if (u <= 0.4) assert.deepEqual(lower, originalLower, 'Left city placement stays unchanged')
    else assert.ok(lower.y > originalLower.y, 'Lower center and right lights still move upward')
  }
})

test('wide viewports have lights in the extended scenery at both screen edges', async () => {
  const { createMountainValley } = await import('../src/components/portfolio/scene/mountainValley.ts')
  const valley = createMountainValley()
  const positions = valley.getObjectByName('Valley lights').geometry.getAttribute('position')
  const camera = new PerspectiveCamera()
  const point = new Vector3()
  for (const [width, height] of [[2560, 1080], [3440, 1440]]) {
    updateSceneCamera(camera, { width, height, pitch: 0, yaw: 0, pointer: { x: 0, y: 0 } })
    const counts = [0, 0]
    for (let index = 0; index < positions.count; index++) {
      point.fromBufferAttribute(positions, index).project(camera)
      if (Math.abs(point.y) > 1) continue
      const x = (point.x + 1) * width / 2
      if (x >= 0 && x < 200) counts[0]++
      if (x > width - 200 && x <= width) counts[1]++
    }
    assert.ok(counts[0] > 30, `City outskirts reach the leftmost 200px at ${width}px`)
    assert.ok(counts[1] >= 2, `Sparse lights reach the rightmost 200px at ${width}px`)
  }
  valley.traverse(object => {
    object.geometry?.dispose()
    object.material?.dispose()
  })
})

test('settlement glow follows dense light patches while preserving gaps and ignoring isolated dots', async () => {
  const { BufferGeometry, Float32BufferAttribute } = await import('three')
  const { createSettlementGlow } = await import('../src/components/portfolio/scene/settlementGlow.ts')
  const { imageWidth, imageHeight, imageTop, backdropWidth } = await import('../src/components/portfolio/scene/valleyLayout.ts')
  const positions = []
  const add = (u, v) => positions.push((u - 0.5) * imageWidth, imageTop - (1 - v) * imageHeight, -100)
  for (const [u, v] of [[0.25, 0.75], [0.35, 0.75], [0.55, 0.73], [-0.1, 0.75]]) {
    for (let index = 0; index < 20; index++) add(u, v)
  }
  add(0.8, 0.74)
  const geometry = new BufferGeometry().setAttribute('position', new Float32BufferAttribute(positions, 3))
  const texture = createSettlementGlow(geometry, geometry.getAttribute('position').count)
  const { data, width, height } = texture.image
  const sample = (u, v, channel = 0) => data[(Math.round(v * (height - 1)) * width + Math.round(((u - 0.5) * imageWidth / backdropWidth + 0.5) * (width - 1))) * 4 + channel]
  const patch = sample(0.25, 0.75)
  assert.ok(patch > 20, 'A dense neighborhood creates a soft local glow')
  assert.ok(sample(0.35, 0.75) > patch * 0.5 && sample(0.55, 0.73) > patch * 0.5, 'Separate neighborhoods retain their own glow')
  assert.ok(sample(0.3, 0.75) < patch * 0.05, 'Dark space between neighborhoods stays dark')
  assert.ok(sample(0.8, 0.74) < patch * 0.05, 'An isolated light does not create a settlement-sized glow')
  assert.ok(sample(-0.1, 0.75) > 20, 'City lights outside the original image retain their own glow')
  assert.equal(sample(0.1, 0.75), 0, 'Side glow is not mirrored onto the original image')
  const inner = sample(0.25 + 9 / width, 0.75)
  const outer = sample(0.25 + 24 / width, 0.75)
  assert.ok(inner > 0 && inner < patch && outer < inner, 'The glow fades gradually instead of ending at a hard edge')
  assert.ok(sample(0.25 + 24 / width, 0.75, 1) > 0, 'Broad haze extends beyond the local glow')
  geometry.dispose()
  texture.dispose()
})

test('settlement lights stay constant while sparse traffic events animate and respect reduced motion', async () => {
  const { SceneEnvironment } = await import('../src/components/portfolio/scene/SceneEnvironment.ts')
  const { ridgeLightCount, mountainRidgeLightCount } = await import('../src/components/portfolio/scene/ValleyLightEvents.ts')
  const environment = new SceneEnvironment()
  const lights = environment.group.getObjectByName('Valley lights')
  const events = environment.group.getObjectByName('Valley light events')
  const steadyBrightness = Array.from(lights.geometry.getAttribute('brightness').array)
  const initialEvents = Array.from(events.geometry.getAttribute('brightness').array)
  assert.deepEqual(lights.material.uniforms, {}, 'Settlement lighting has no animation clock')
  assert.ok(events.geometry.getAttribute('position').count - ridgeLightCount - mountainRidgeLightCount < steadyBrightness.length * 0.04, 'Traffic remains sparse alongside the mountain lights')
  const camera = { width: 1600, height: 1000, pitch: 0, yaw: 0, pointer: { x: 0, y: 0 } }
  for (let frame = 0; frame < 240; frame++) environment.update(camera, 1 / 60, false)
  assert.deepEqual(Array.from(lights.geometry.getAttribute('brightness').array), steadyBrightness)
  assert.notDeepEqual(Array.from(events.geometry.getAttribute('brightness').array), initialEvents)
  const snapshot = () => ['position', 'color', 'brightness'].map(name => Array.from(events.geometry.getAttribute(name).array))
  const paused = snapshot()
  for (let frame = 0; frame < 120; frame++) environment.update(camera, 1 / 60, true)
  assert.deepEqual(snapshot(), paused, 'Reduced motion freezes traffic positions, colors and flashes')
  environment.dispose()
  environment.group.traverse(object => {
    object.geometry?.dispose()
    object.material?.dispose()
  })
})

test('airport lights form a compact red row and flicker independently', async () => {
  const { ValleyLightEvents, ridgeLightCount } = await import('../src/components/portfolio/scene/ValleyLightEvents.ts')
  const { getValleyPosition } = await import('../src/components/portfolio/scene/valleyLayout.ts')
  const events = new ValleyLightEvents()
  const geometry = events.points.geometry
  const positions = geometry.getAttribute('position')
  const colors = geometry.getAttribute('color')
  const brightnesses = geometry.getAttribute('brightness')
  const states = Array.from({ length: ridgeLightCount }, () => new Set())
  let staggered = false
  for (let frame = 0; frame < 120; frame++) {
    events.update(frame * 0.05)
    let active = 0
    for (let dot = 0; dot < ridgeLightCount; dot++) {
      const index = positions.count - ridgeLightCount + dot
      const brightness = brightnesses.getX(index)
      states[dot].add(brightness)
      if (!brightness) continue
      active++
      const progress = dot / (ridgeLightCount - 1)
      const expected = getValleyPosition(0.51 + progress * 0.13, 0.281 + progress * 0.006)
      assert.ok(new Vector3().fromBufferAttribute(positions, index).distanceTo(expected) < 0.00001)
      assert.ok(colors.getX(index) > colors.getY(index) * 5)
    }
    if (active > 0 && active < ridgeLightCount) staggered = true
  }
  assert.ok(states.every(state => state.has(0) && state.has(2)), 'Every dot flickers on and off')
  assert.ok(staggered, 'Dots flicker at different times')
  geometry.dispose()
  events.points.material.dispose()
})

test('right mountain lights form an aligned row from the right edge toward the center', async () => {
  const { ValleyLightEvents, ridgeLightCount, mountainRidgeLightCount } = await import('../src/components/portfolio/scene/ValleyLightEvents.ts')
  const { imageTop, imageHeight } = await import('../src/components/portfolio/scene/valleyLayout.ts')
  const events = new ValleyLightEvents()
  const positions = events.points.geometry.getAttribute('position')
  const colors = events.points.geometry.getAttribute('color')
  const brightnesses = events.points.geometry.getAttribute('brightness')
  const start = positions.count - ridgeLightCount - mountainRidgeLightCount
  const states = Array.from({ length: mountainRidgeLightCount }, () => new Set())
  const locations = new Map()
  let staggered = false
  for (let frame = 0; frame < 200; frame++) {
    events.update(frame * 0.05)
    let active = 0
    for (let dot = 0; dot < mountainRidgeLightCount; dot++) {
      const index = start + dot
      const brightness = brightnesses.getX(index)
      states[dot].add(brightness)
      if (!brightness) continue
      active++
      const point = new Vector3().fromBufferAttribute(positions, index)
      if (locations.has(dot)) assert.ok(point.distanceTo(locations.get(dot)) < 0.00001)
      locations.set(dot, point)
      assert.ok(point.x >= 8 && point.x <= 105)
      const imageV = (imageTop - point.y) / imageHeight
      assert.ok(imageV > 0.228 && imageV < 0.249, 'Red dots sit on the lower mountain slope above the valley')
      assert.ok(colors.getX(index) > colors.getY(index) * 5)
    }
    if (active > 0 && active < mountainRidgeLightCount) staggered = true
  }
  assert.ok(states.every(state => state.has(0) && state.has(2)))
  assert.ok(staggered)
  assert.ok(Math.abs(locations.get(0).x - 105) < 0.00001, 'The row starts at the right image edge')
  assert.ok(Math.abs(locations.get(mountainRidgeLightCount - 1).x - 8.4) < 0.00001, 'The row reaches toward the center')
  for (let dot = 1; dot < mountainRidgeLightCount; dot++) {
    assert.equal(locations.get(dot).y, locations.get(0).y, 'All red dots share one horizontal line')
    assert.ok(locations.get(dot).x < locations.get(dot - 1).x)
  }
  events.points.geometry.dispose()
  events.points.material.dispose()
})

test('traffic lights switch sharply, moving lights follow the valley, and beacons flash briefly', async () => {
  const { ValleyLightEvents } = await import('../src/components/portfolio/scene/ValleyLightEvents.ts')
  const { clearsForeground } = await import('../src/components/portfolio/scene/valleyLayout.ts')
  const events = new ValleyLightEvents()
  const geometry = events.points.geometry
  const brightnesses = geometry.getAttribute('brightness')
  const positions = geometry.getAttribute('position')
  const colors = geometry.getAttribute('color')
  const previousPositions = new Map()
  const beaconRuns = new Map()
  const observed = new Set()
  let movement = false
  let amber = false
  const crossingFrames = new Map()
  const point = new Vector3()
  events.update(4.1)
  assert.ok(Array.from(brightnesses.array).includes(3), 'The first red flash appears within a few seconds')
  for (let frame = 0; frame < 3000; frame++) {
    events.update(frame * 0.02)
    for (let index = 0; index < brightnesses.count; index++) {
      const brightness = brightnesses.getX(index)
      assert.ok([0, 1.8, 2, 3, 3.5, 5].some(value => Math.abs(value - brightness) < 0.000001), 'Lights switch directly between off and their event brightness')
      if (brightness === 5) {
        const run = (beaconRuns.get(index) ?? 0) + 1
        beaconRuns.set(index, run)
        assert.ok(run <= 7, 'Airport flashes last about 0.12 seconds rather than slowly glowing')
      } else beaconRuns.set(index, 0)
      if (!brightness) continue
      observed.add(brightness.toFixed(1))
      point.fromBufferAttribute(positions, index)
      assert.equal(point.z, -100)
      assert.ok(clearsForeground(point), 'Active events remain above the foreground hill')
      const previous = previousPositions.get(index)
      if (previous && point.distanceTo(previous) > 0.01) movement = true
      previousPositions.set(index, point.clone())
      if (brightness === 2 && colors.getY(index) > 0.3) amber = true
      if (brightness === 3) {
        crossingFrames.set(index, (crossingFrames.get(index) ?? 0) + 1)
        assert.ok(colors.getX(index) > colors.getY(index) * 5, 'Crossing flashes are red')
      }
    }
  }
  assert.deepEqual([...observed].sort(), ['1.8', '2.0', '3.0', '3.5', '5.0'])
  assert.ok(movement, 'Passing vehicles and trains change position')
  assert.ok(amber, 'Traffic signals change from red to amber')
  assert.ok(crossingFrames.size > 0)
  for (const frames of crossingFrames.values()) assert.ok(frames < 300, 'Each crossing dot stays off more than 90% of the time')
  geometry.dispose()
  events.points.material.dispose()
})

test('left tunnel routes reach the mountain and the train disappears carriage by carriage', async () => {
  const { ValleyLightEvents } = await import('../src/components/portfolio/scene/ValleyLightEvents.ts')
  const { getRoadPosition, tunnelRoadIndices, tunnelRailIndices } = await import('../src/components/portfolio/scene/valleyLayout.ts')
  const routeIndices = [...tunnelRoadIndices, ...tunnelRailIndices]
  const starts = routeIndices.map(index => getRoadPosition(index, 0).x)
  assert.ok(Math.max(...starts) - Math.min(...starts) > 55, 'Routes start across the left city, including near the screen edge')
  for (const indices of [tunnelRoadIndices, tunnelRailIndices]) {
    assert.ok(getRoadPosition(indices[0], 1).distanceTo(getRoadPosition(indices[1], 1)) < 0.00001, 'Each pair converges at one tunnel')
  }
  const events = new ValleyLightEvents()
  const positions = events.points.geometry.getAttribute('position')
  const brightnesses = events.points.geometry.getAttribute('brightness')
  const entrance = getRoadPosition(tunnelRailIndices[0], 1)
  const approach = getRoadPosition(tunnelRailIndices[0], 0)
  const roadEntrance = getRoadPosition(tunnelRoadIndices[0], 1)
  assert.ok(entrance.x < approach.x && entrance.y > approach.y)
  assert.ok(roadEntrance.distanceTo(entrance) > 1, 'Road and railway have separate entrances')
  let closest = Infinity
  let previousNear = 0
  let disappearing = false
  const point = new Vector3()
  for (let frame = 0; frame < 3000; frame++) {
    events.update(frame * 0.02)
    let near = 0
    for (let index = 0; index < positions.count; index++) {
      if (Math.abs(brightnesses.getX(index) - 1.8) > 0.00001) continue
      point.fromBufferAttribute(positions, index)
      const distance = point.distanceTo(entrance)
      closest = Math.min(closest, distance)
      if (distance < 3) near++
    }
    if (previousNear >= 2 && near > 0 && near < previousNear) disappearing = true
    previousNear = near
  }
  assert.ok(closest < 0.08, 'Train lights reach the tunnel entrance')
  assert.ok(disappearing, 'Carriage lights disappear individually at the entrance')
  events.points.geometry.dispose()
  events.points.material.dispose()
})

test('the left city and right village retain localized glow around a sparse central airport', async () => {
  const { SceneEnvironment } = await import('../src/components/portfolio/scene/SceneEnvironment.ts')
  const { imageTop, imageHeight, imageWidth, backdropWidth } = await import('../src/components/portfolio/scene/valleyLayout.ts')
  const models = new SceneModels(await loadScene())
  const environment = new SceneEnvironment()
  const camera = new PerspectiveCamera()
  const raycaster = new Raycaster()
  const positions = environment.group.getObjectByName('Valley lights').geometry.getAttribute('position')
  const hill = environment.group.getObjectByName('Foreground hill')
  const point = new Vector3()
  let villageLights = 0
  let cityLights = 0
  let middleLights = 0
  let upperMiddleLights = 0
  let airportLights = 0
  let rightOutskirts = 0
  const gapLights = [0, 0, 0]
  for (let index = 0; index < positions.count; index++) {
    point.fromBufferAttribute(positions, index)
    const u = point.x / 210 + 0.5
    const valleyV = (imageTop - point.y - 50 / 900 * 100) / imageHeight + 0.008 + 60 / 1440
    if (u >= 0.51 && u <= 0.64 && valleyV > 0.281 && valleyV < 0.293) airportLights++
    if (u > 0.82 && u < 1.12) rightOutskirts++
    if (u > 0.745 && u < 0.82) villageLights++
    if (u > 0.04 && u < 0.4) cityLights++
    if (u > 0.4 && u < 0.82 && (u < 0.745 || u > 0.82)) middleLights++
    const designY = 520 - point.y / 100 * 900
    if (u > 0.4 && u < 0.82 && designY > 570 && designY < 690) upperMiddleLights++
    if (u > 0.1 && u < 0.21) gapLights[0]++
    if (u > 0.4 && u < 0.47) gapLights[1]++
    if (u > 0.65 && u < 0.85) gapLights[2]++
  }
  assert.ok(airportLights >= 30, 'Two short runway edges define the airport between the settlements')
  assert.ok(rightOutskirts > 40, 'Scattered lights and road lights continue beyond the right village')
  assert.ok(villageLights > 60, 'The compact village fills the exposed right side')
  assert.ok(gapLights.every(count => count > 15), 'Additional lights fill each of the left, middle, and right gaps')
  assert.ok(gapLights[0] > 150, 'The city extends into the previously empty left side')
  assert.ok(upperMiddleLights > 60, 'Center-right lights fill the upper valley instead of collecting near the foreground')
  assert.ok(cityLights > middleLights * 2, 'The city remains substantially denser than the scattered middle lights')
  assert.ok(villageLights / 0.075 > middleLights / 0.345, 'The village is denser than the intervening valley')
  const shader = { uniforms: {}, vertexShader: '', fragmentShader: '' }
  environment.group.getObjectByName('Mountain image').material.onBeforeCompile(shader, {})
  const glow = shader.uniforms.settlementGlowMap.value.image
  const glowByRegion = [0, 0, 0]
  for (let y = 0; y < glow.height; y++) {
    for (let x = 0; x < glow.width; x++) {
      const u = (x / (glow.width - 1) - 0.5) * backdropWidth / imageWidth + 0.5
      const value = glow.data[(y * glow.width + x) * 4]
      if (u < 0.45) glowByRegion[0] += value
      else if (u > 0.71 && u < 0.85) glowByRegion[2] += value
      else glowByRegion[1] += value
    }
  }
  assert.ok(glowByRegion[0] > 0 && glowByRegion[2] > 0, 'Both the city and village receive settlement glow')
  assert.equal(glowByRegion[1], 0, 'Scattered middle lights and tiny patches produce no settlement glow')
  for (const [width, height] of [[375, 812], [1600, 1000], [1920, 1080]]) {
    models.group.updateMatrixWorld(true)
    environment.group.updateMatrixWorld(true)
    updateSceneCamera(camera, { width, height, pitch: 0, yaw: 0, pointer: { x: 0, y: 0 } })
    let visibleValleyLights = 0
    let sampledLights = 0
    for (let index = 0; index < positions.count; index += 8) {
      sampledLights++
      point.fromBufferAttribute(positions, index).project(camera)
      if (Math.abs(point.x) > 1 || Math.abs(point.y) > 1) continue
      raycaster.setFromCamera(new Vector2(point.x, point.y), camera)
      const hits = raycaster.intersectObjects([models.group, hill], true)
      if (!hits.length) visibleValleyLights++
    }
    assert.ok(visibleValleyLights > sampledLights * 0.15, `Valley lights remain visible around the foreground at ${width}px`)
  }
  models.dispose()
  environment.dispose()
  environment.group.traverse(object => {
    object.geometry?.dispose()
    object.material?.dispose()
  })
})

test('seat and all four wheels stay on the shared ground across animation and viewport sizes', async () => {
  const { SceneEnvironment } = await import('../src/components/portfolio/scene/SceneEnvironment.ts')
  const { getGroundHeight } = await import('../src/components/portfolio/scene/foregroundGround.ts')
  const models = new SceneModels(await loadScene())
  const environment = new SceneEnvironment()
  const camera = new PerspectiveCamera()
  const raycaster = new Raycaster()
  const surface = environment.group.getObjectByName('Parking surface')
  const hill = environment.group.getObjectByName('Foreground hill').children[0]
  const initialShape = Array.from(hill.geometry.getAttribute('position').array)
  const seat = new Vector3(-0.6, getGroundHeight(-0.6) - 0.003, -5.75)
  const car = models.group.getObjectByName('Car anchor')
  const carMatrix = car.matrixWorld.toArray()
  let pants
  const wheels = []
  models.group.traverse(object => {
    if (object.name === 'Ch08_Pants') pants = object
    if (object.isMesh && object.material.name.startsWith('RB1c_Tire_')) wheels.push(object)
  })
  assert.ok(pants)
  assert.equal(wheels.length, 4)
  environment.group.updateMatrixWorld(true)
  for (const [width, height] of [[1600, 1000], [375, 812], [768, 1024], [2560, 1080], [1600, 1000]]) {
    updateSceneCamera(camera, { width, height, pitch: 0, yaw: 0, pointer: { x: 0, y: 0 } })
    for (const delta of [0, 0.7, 1.3]) {
      models.update(delta, false)
      models.group.updateMatrixWorld(true)
      const point = new Vector3()
      let seatDistance = Infinity
      const positions = pants.geometry.getAttribute('position')
      for (let index = 0; index < positions.count; index++) {
        pants.getVertexPosition(index, point).applyMatrix4(pants.matrixWorld)
        seatDistance = Math.min(seatDistance, point.distanceTo(seat))
      }
      assert.ok(seatDistance < 0.00001, 'The seated contact stays planted during the animation')
      raycaster.set(seat.clone().add(new Vector3(0, 1, 0)), new Vector3(0, -1, 0))
      const seatGround = raycaster.intersectObject(surface)[0]
      assert.ok(seatGround, 'The seated point is supported by the rendered surface')
      assert.ok(Math.abs(seatGround.point.y - seat.y) < 0.006)
      const wheelCenter = new Vector3()
      for (const wheel of wheels) {
        let bottom = new Vector3(0, Infinity, 0)
        const vertices = wheel.geometry.getAttribute('position')
        for (let index = 0; index < vertices.count; index++) {
          wheel.getVertexPosition(index, point).applyMatrix4(wheel.matrixWorld)
          if (point.y < bottom.y) bottom.copy(point)
        }
        wheelCenter.add(bottom)
        raycaster.set(bottom.clone().add(new Vector3(0, 1, 0)), new Vector3(0, -1, 0))
        const ground = raycaster.intersectObject(surface)[0]
        assert.ok(ground, 'Each wheel has rendered terrain beneath it')
        assert.ok(Math.abs(bottom.y - ground.point.y) < 0.015, 'Every wheel touches the parking surface')
      }
      wheelCenter.divideScalar(wheels.length)
      assert.ok(Math.abs(wheelCenter.x + 3.2) < 0.00001 && Math.abs(wheelCenter.z + 4.8) < 0.00001)
      assert.deepEqual(car.matrixWorld.toArray(), carMatrix, 'The car stays fixed rather than repositioning on resize')
      assert.deepEqual(Array.from(hill.geometry.getAttribute('position').array), initialShape)
    }
  }
  models.dispose()
  environment.dispose()
  environment.group.traverse(object => {
    object.geometry?.dispose()
    object.material?.dispose()
  })
})

test('the foreground ground and silhouette share one continuous boundary', async () => {
  const { createGroundSurface, getGroundHeight } = await import('../src/components/portfolio/scene/foregroundGround.ts')
  const { getHillHeight, hillEdge } = await import('../src/components/portfolio/scene/hillGeometry.ts')
  const geometry = createGroundSurface()
  const positions = geometry.getAttribute('position')
  for (let index = 0; index < positions.count; index += 25) {
    const x = positions.getX(index)
    const y = positions.getY(index)
    const depth = -positions.getZ(index)
    const screenX = 800 + x / depth * 900
    const screenY = 520 - y / depth * 900
    assert.ok(Math.abs(getHillHeight(screenX) - screenY) < 0.5, 'Rendered ground edge matches the hill silhouette without separate shelves')
  }
  assert.ok(hillEdge.every((point, index) => index === 0 || point[0] > hillEdge[index - 1][0]), 'The hill boundary never folds over itself')
  assert.ok(Math.abs(getGroundHeight(-0.6) + 1.6101323680326249) < 0.000001, 'The character seat follows the lowered foreground')
  geometry.dispose()
})

test('swapped car and tree occupy opposite sides with terrain under the tree', async () => {
  const { SceneEnvironment } = await import('../src/components/portfolio/scene/SceneEnvironment.ts')
  const models = new SceneModels(await loadScene())
  const environment = new SceneEnvironment()
  const surface = environment.group.getObjectByName('Parking surface')
  const tree = models.group.getObjectByName('Tree anchor')
  models.group.updateMatrixWorld(true)
  environment.group.updateMatrixWorld(true)
  assert.ok(tree)
  assert.ok(models.group.getObjectByName('Car anchor').getWorldPosition(new Vector3()).x < 0)
  const bottom = new Vector3(0, Infinity, 0)
  const point = new Vector3()
  tree.traverse(object => {
    if (!object.isMesh || object.material.name !== 'Tree_0Mat') return
    const positions = object.geometry.getAttribute('position')
    for (let index = 0; index < positions.count; index++) {
      object.getVertexPosition(index, point).applyMatrix4(object.matrixWorld)
      if (point.y < bottom.y) bottom.copy(point)
    }
  })
  assert.ok(bottom.x > 0, 'The tree sits on the right')
  const raycaster = new Raycaster(bottom.clone().add(new Vector3(0, 1, 0)), new Vector3(0, -1, 0))
  const ground = raycaster.intersectObject(surface)[0]
  assert.ok(ground, 'The tree base has rendered terrain beneath it')
  assert.ok(Math.abs(bottom.y - ground.point.y) < 0.02, 'The tree base rests on the reshaped hill')
  models.dispose()
  environment.dispose()
  environment.group.traverse(object => {
    object.geometry?.dispose()
    object.material?.dispose()
  })
})

test('the seated character shoes remain visible above the foreground terrain', async () => {
  const { SceneEnvironment } = await import('../src/components/portfolio/scene/SceneEnvironment.ts')
  const models = new SceneModels(await loadScene())
  const environment = new SceneEnvironment()
  const camera = new PerspectiveCamera()
  updateSceneCamera(camera, { width: 1912, height: 1080, pitch: 0, yaw: 0, pointer: { x: 0, y: 0 } })
  models.group.updateMatrixWorld(true)
  environment.group.updateMatrixWorld(true)
  const shoes = models.group.getObjectByName('Ch08_Sneakers')
  assert.ok(shoes)
  const raycaster = new Raycaster()
  let visible = 0
  let sampled = 0
  const point = new Vector3()
  for (let index = 0; index < shoes.geometry.getAttribute('position').count; index += 10) {
    shoes.getVertexPosition(index, point).applyMatrix4(shoes.matrixWorld)
    const ndc = point.clone().project(camera)
    raycaster.setFromCamera(new Vector2(ndc.x, ndc.y), camera)
    const terrain = raycaster.intersectObject(environment.group.getObjectByName('Foreground hill'), true)[0]
    if (!terrain || terrain.distance >= raycaster.ray.origin.distanceTo(point) - 0.001) visible++
    sampled++
  }
  assert.ok(visible / sampled > 0.6, 'Most of the shoes clear the terrain instead of being hidden by the flat hill outline')
  models.dispose()
  environment.dispose()
  environment.group.traverse(object => {
    object.geometry?.dispose()
    object.material?.dispose()
  })
})

test('the tree drops occasional idle leaves, responds to canopy hover, and respects reduced motion', async () => {
  const models = new SceneModels(await loadScene())
  const leaves = () => models.group.children.filter(object => object.name === 'Falling leaf')
  const idleLeaves = new Set()
  for (let frame = 0; frame < 32; frame++) {
    models.update(0.25, false)
    for (const leaf of leaves()) idleLeaves.add(leaf.uuid)
  }
  assert.ok(idleLeaves.size >= 3 && idleLeaves.size <= 15, 'Idle leaves fall in occasional small clusters')
  const camera = new PerspectiveCamera()
  updateSceneCamera(camera, { width: 1600, height: 1000, pitch: 0, yaw: 0, pointer: { x: 0, y: 0 } })
  const projection = new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
  let foliage
  models.group.traverse(object => {
    if (object.isMesh && object.material.name === 'Tree_1Mat') foliage = object
  })
  assert.ok(foliage)
  const positions = foliage.geometry.getAttribute('position')
  const stride = Math.max(1, Math.floor(positions.count / 160))
  let hoverPoint
  for (let index = 0; index < positions.count; index += stride) {
    const point = new Vector3().fromBufferAttribute(positions, index).applyMatrix4(foliage.matrixWorld).applyMatrix4(projection)
    if (Math.abs(point.x) < 0.95 && Math.abs(point.y) < 0.95 && Math.abs(point.z) < 1) {
      hoverPoint = point
      break
    }
  }
  assert.ok(hoverPoint, 'The canopy has a visible hover target')
  const shader = { uniforms: {}, vertexShader: '#include <common>\n#include <begin_vertex>\n#include <project_vertex>', fragmentShader: '#include <common>\n#include <map_fragment>\n#include <lights_fragment_end>' }
  foliage.material.onBeforeCompile(shader, {})
  models.updateTreeHover({ x: hoverPoint.x, y: hoverPoint.y, active: true }, projection)
  const previousLeaves = new Set(leaves().map(leaf => leaf.uuid))
  const hoverLeaves = new Set()
  for (let frame = 0; frame < 20; frame++) {
    models.update(0.1, false)
    for (const leaf of leaves()) if (!previousLeaves.has(leaf.uuid)) hoverLeaves.add(leaf.uuid)
  }
  assert.ok(hoverLeaves.size >= 10, 'Hovering releases fuller leaf showers')
  assert.ok(shader.uniforms.uWindStrength.value > 2, 'Hovering strengthens the tree sway')
  for (let frame = 0; frame < 80; frame++) {
    models.update(0.1, false)
    assert.ok(leaves().length <= 48, 'Hovering never produces an unbounded number of leaves')
  }
  models.updateTreeHover({ x: 0, y: 0, active: false }, projection)
  for (let frame = 0; frame < 10; frame++) models.update(0.1, false)
  assert.ok(shader.uniforms.uWindStrength.value < 1.1, 'The tree gently returns to its idle sway')
  models.update(0.1, true)
  assert.equal(leaves().length, 0, 'Reduced motion removes falling leaves')
  assert.equal(shader.uniforms.uWindStrength.value, 0, 'Reduced motion disables tree sway')
  models.update(10, true)
  assert.equal(leaves().length, 0, 'Reduced motion prevents idle leaf drops')
  models.dispose()
})

test('whole-scene framing keeps proportions and relative ground anchors through resize round trips', async () => {
  const { getSceneFrame } = await import('../src/components/portfolio/scene/sceneFraming.ts')
  const { getGroundHeight } = await import('../src/components/portfolio/scene/foregroundGround.ts')
  const camera = new PerspectiveCamera()
  const anchors = [new Vector3(-0.6, getGroundHeight(-0.6), -5.75), new Vector3(-3.2, getGroundHeight(-3.2), -4.8)]
  let reference
  for (const [width, height] of [[1600, 1000], [375, 812], [390, 844], [768, 1024], [2560, 1080], [1600, 1000]]) {
    const frame = getSceneFrame(width, height)
    updateSceneCamera(camera, { width, height, pitch: 0, yaw: 0, pointer: { x: 0, y: 0 } })
    const screen = point => {
      const ndc = point.clone().project(camera)
      return new Vector2((ndc.x + 1) * width / 2, (1 - ndc.y) * height / 2)
    }
    const origin = screen(new Vector3(0, 0, -4))
    const horizontal = origin.distanceTo(screen(new Vector3(1, 0, -4)))
    const vertical = origin.distanceTo(screen(new Vector3(0, 1, -4)))
    assert.ok(Math.abs(horizontal - vertical) < 0.00001, 'The camera never stretches models or terrain')
    const relative = screen(anchors[1]).sub(screen(anchors[0])).divideScalar(frame.scale)
    reference ??= relative.clone()
    assert.ok(relative.distanceTo(reference) < 0.00001, 'Both anchors scale together without drifting')
  }
})

test('frequent bright meteor trails run independently of satellites and stop for reduced motion', async () => {
  const { SkyLightEvents } = await import('../src/components/portfolio/scene/SkyLightEvents.ts')
  for (const [width, height, pitch] of [[1600, 1000, 0], [375, 812, 0], [1600, 1000, 1.12]]) {
    const events = new SkyLightEvents()
    const points = events.group.getObjectByName('Shooting star')
    const satellite = events.group.getObjectByName('Satellite')
    let passes = 0
    let wasActive = false
    let overlapping = false
    const uniforms = points.material.uniforms
    const camera = { width, height, pitch, yaw: 0.16, pointer: { x: 0, y: 0 } }
    const projection = new PerspectiveCamera()
    updateSceneCamera(projection, camera)
    let firstMeteorTime = Infinity
    let meteorFrames = 0
    let satelliteFrames = 0
    let quietFrames = 0
    let previous = undefined
    let movement = false
    for (let frame = 0; frame < 1000; frame++) {
      events.update(camera, 0.05, false)
      const satelliteActive = satellite.visible && satellite.geometry.getAttribute('brightness').getX(0) > 0
      if (satelliteActive) satelliteFrames++
      if (points.visible && !wasActive) passes++
      wasActive = points.visible
      if (satelliteActive && points.visible) overlapping = true
      if (!points.visible) {
        quietFrames++
        previous = undefined
        continue
      }
      const active = uniforms.strength.value > 0
      if (active) {
        meteorFrames++
        firstMeteorTime = Math.min(firstMeteorTime, (frame + 1) * 0.05)
      }
      if (!active) continue
      const point = uniforms.head.value.clone()
      if (previous && point.distanceTo(previous) > 0.001) movement = true
      previous = point.clone()
      point.project(projection)
      if (pitch === 0 && active) assert.ok(point.y > 0.6, 'Intro shooting stars stay high above the mountain line')
      assert.ok(Math.abs(point.x) < 1 && point.y > 0.25 && point.y < 0.9, 'Effects remain in the visible sky')
    }
    assert.ok(firstMeteorTime < 2.5, 'A shooting star appears shortly after opening the intro')
    assert.ok(meteorFrames > 0 && meteorFrames < 400, 'Shooting stars are brief')
    assert.ok(passes >= 2 && passes <= 5, 'Shooting stars remain occasional throughout the first fifty seconds')
    assert.ok(overlapping, 'Satellite passes do not block shooting stars')
    assert.ok(satelliteFrames > 200, 'Satellites travel slowly as one dot')
    assert.ok(quietFrames > 300, 'Sky effects leave quiet intervals')
    assert.ok(movement)
    const snapshot = [uniforms.head.value.toArray(), uniforms.tail.value.toArray(), uniforms.strength.value]
    for (let frame = 0; frame < 120; frame++) events.update(camera, 0.05, true)
    assert.equal(events.group.visible, false)
    assert.deepEqual([uniforms.head.value.toArray(), uniforms.tail.value.toArray(), uniforms.strength.value], snapshot)
    events.update(camera, 0.05, false)
    assert.equal(events.group.visible, true)
    points.geometry.dispose()
    points.material.dispose()
    satellite.geometry.dispose()
    satellite.material.dispose()
  }
})

test('star field covers the About sky and every corner across viewport sizes', async () => {
  const { createStarField } = await import('../src/components/portfolio/scene/starField.ts')
  const stars = createStarField()
  const positions = stars.geometry.getAttribute('position')
  assert.ok(positions.count > 4000)
  assert.ok(new Set(stars.geometry.getAttribute('starSize').array).size > 100)
  assert.ok(new Set(stars.geometry.getAttribute('brightness').array).size > 100)
  const camera = new PerspectiveCamera()
  const point = new Vector3()
  for (const [width, height] of [[375, 812], [1600, 1000], [3440, 1440]]) {
    for (const yaw of [0, 0.16]) {
      updateSceneCamera(camera, { width, height, pitch: 1.12, yaw, pointer: { x: 0, y: 0 } })
      const cells = Array(9).fill(0)
      for (let index = 0; index < positions.count; index++) {
        point.fromBufferAttribute(positions, index).applyMatrix4(camera.matrixWorldInverse)
        if (point.z >= 0) continue
        point.applyMatrix4(camera.projectionMatrix)
        if (Math.abs(point.x) >= 1 || Math.abs(point.y) >= 1) continue
        const column = Math.floor((point.x + 1) / 2 * 3)
        const row = Math.floor((point.y + 1) / 2 * 3)
        cells[row * 3 + column]++
      }
      assert.ok(cells.every(count => count >= 3), `Stars fill all nine sky regions at ${width}px and yaw ${yaw}: ${cells}`)
    }
  }
  stars.geometry.dispose()
  stars.material.dispose()
})

test('shooting star streak grows, tapers away, and fades smoothly within one pass', async () => {
  const { ShootingStar } = await import('../src/components/portfolio/scene/ShootingStar.ts')
  const event = new ShootingStar()
  const streak = event.group.getObjectByName('Shooting star')
  const uniforms = streak.material.uniforms
  const camera = { width: 1600, height: 1000, pitch: 0, yaw: 0, pointer: { x: 0, y: 0 } }
  const strengths = []
  const lengths = []
  for (let frame = 0; frame < 180; frame++) {
    event.update(camera, 1 / 60, false)
    if (!streak.visible) continue
    strengths.push(uniforms.strength.value)
    lengths.push(uniforms.head.value.distanceTo(uniforms.tail.value))
  }
  assert.ok(strengths.length > 30 && strengths.length < 80, 'The pass lasts around one second')
  assert.ok(strengths[0] < 0.01 && strengths.at(-1) < 0.2)
  assert.ok(Math.max(...strengths) > 0.95)
  assert.ok(strengths.every((value, index) => !index || Math.abs(value - strengths[index - 1]) < 0.2), 'Brightness changes continuously')
  assert.ok(lengths[0] < 0.01 && lengths.at(-1) < Math.max(...lengths) * 0.25, 'The streak grows and then contracts')
  assert.equal(streak.visible, false)
  assert.equal(uniforms.strength.value, 0)
  streak.geometry.dispose()
  streak.material.dispose()
})

test('active sky events request continuous frames and reduced motion disables the request', async () => {
  const { SceneEnvironment } = await import('../src/components/portfolio/scene/SceneEnvironment.ts')
  const environment = new SceneEnvironment()
  const camera = { width: 1600, height: 1000, pitch: 1.12, yaw: 0, pointer: { x: 0, y: 0 } }
  assert.equal(environment.hasActiveSkyEvent, false)
  for (let frame = 0; frame < 80; frame++) environment.update(camera, 1 / 60, false)
  assert.equal(environment.hasActiveSkyEvent, true, 'The shooting star requests full frame rate even when the foreground is out of view')
  environment.update(camera, 1 / 60, true)
  assert.equal(environment.hasActiveSkyEvent, false)
  environment.update(camera, 1 / 60, false)
  assert.equal(environment.hasActiveSkyEvent, true)
  for (let frame = 0; frame < 120; frame++) environment.update(camera, 1 / 60, false)
  assert.equal(environment.hasActiveSkyEvent, false, 'The sky returns to its idle cadence between passes')
  environment.dispose()
  environment.group.traverse(object => {
    object.geometry?.dispose()
    object.material?.dispose()
  })
})

test('Contact returns to the intro framing and section poses settle without sway', () => {
  const anchors = { about: 1000, projects: 2100, contact: 3200 }
  const stops = [0, anchors.about, anchors.projects, anchors.contact]
  const poses = stops.map(scroll => getCameraPose(scroll, anchors))
  assert.equal(new Set(poses.slice(0, 3).map(pose => `${pose.pitch},${pose.yaw}`)).size, 3)
  assert.equal(poses[3].pitch, poses[0].pitch)
  assert.equal(poses[3].yaw, poses[0].yaw)
  for (let index = 0; index < stops.length; index++) {
    const pose = poses[index]
    assert.ok(Math.abs(pose.motion.roll) < 0.000001)
    const reading = getCameraPose(stops[index] + (index === 0 ? 20 : 150), anchors)
    assert.ok(Math.abs(pose.pitch - reading.pitch) < 0.000001)
    assert.ok(Math.abs(pose.yaw - reading.yaw) < 0.000001)
    assert.deepEqual(pose.motion, reading.motion)
  }
  for (let index = 0; index < stops.length - 1; index++) {
    const middle = stops[index] + (stops[index + 1] - stops[index]) * 0.59
    const moving = getCameraPose(middle, anchors)
    assert.ok(Math.abs(moving.motion.roll) > 0.005)
    assert.ok(Math.abs(moving.motion.x - poses[index].motion.x) > 0.02)
    const reduced = getCameraPose(middle, anchors, true)
    assert.deepEqual(reduced.motion, { roll: 0, x: 0, y: 0, z: 0 })
    assert.equal(reduced.pitch, index === stops.length - 2 ? poses[index].pitch : moving.pitch)
  }
  for (let scroll = 1; scroll <= anchors.contact; scroll++) {
    const before = getCameraPose(scroll - 1, anchors)
    const after = getCameraPose(scroll, anchors)
    assert.ok(Math.abs(after.pitch - before.pitch) < 0.004)
    assert.ok(Math.abs(after.yaw - before.yaw) < 0.001)
    assert.ok(Math.abs(after.motion.roll - before.motion.roll) < 0.0002)
  }
})

test('pointer motion adds restrained mirrored rotation and keeps sky and sun aligned', async () => {
  const { createSunsetSky, updateSunsetSky } = await import('../src/components/portfolio/scene/sunsetSky.ts')
  const { sunPosition } = await import('../src/components/portfolio/scene/sceneLighting.ts')
  const sky = createSunsetSky()
  const projection = new PerspectiveCamera()
  const anchors = { about: 1000, projects: 2100, contact: 3200 }
  for (const [width, height] of [[375, 812], [1600, 1000], [3840, 1080]]) {
    for (const scroll of [0, 590, 1000, 1649, 2100, 2749, 3200]) {
      for (const x of [-1, 0, 1]) {
        const camera = { width, height, ...getCameraPose(scroll, anchors), pointer: { x, y: x * 0.5 } }
        updateSceneCamera(projection, camera)
        assert.ok(Math.abs(projection.rotation.z) < 0.018)
        updateSunsetSky(sky, camera, 1 / 60, false)
        const expected = sunPosition.clone().project(projection)
        assert.ok(Math.abs(sky.uniforms.sun.value.x - (expected.x + 1) / 2) < 0.00001)
        assert.ok(Math.abs(sky.uniforms.sun.value.y - (expected.y + 1) / 2) < 0.00001)
        const rotation = sky.uniforms.viewRotation.value.elements
        assert.ok(Math.abs(rotation[0] - projection.matrixWorld.elements[0]) < 0.00001)
        assert.ok(Math.abs(rotation[4] - projection.matrixWorld.elements[5]) < 0.00001)
      }
    }
  }
  sky.uniforms.cloudMap.value.dispose()
  sky.dispose()
})

test('camera reaches Contact when Work and Contact share the bottom scroll position', () => {
  const anchors = { about: 900, projects: 1400, contact: 1800 }
  const contactPose = getCameraPose(anchors.contact, anchors)

  assert.deepEqual(getCameraPose(1400, { ...anchors, contact: 1400 }), contactPose)
})

test('camera physically travels between sections and holds position while reading', () => {
  const anchors = { about: 1000, projects: 2100, contact: 3200 }
  const camera = new PerspectiveCamera()
  let previous = new Vector3()
  for (const scroll of [0, 1000, 2100, 3200]) {
    const pose = getCameraPose(scroll, anchors)
    const state = { width: 1600, height: 1000, ...pose, pointer: { x: 0, y: 0 } }
    updateSceneCamera(camera, state)
    if (scroll > 0) {
      if (scroll === anchors.contact) assert.equal(camera.position.length(), 0, 'Contact returns to the intro position')
      else assert.ok(camera.position.z < previous.z, 'About and Work advance the camera')
      assert.ok(camera.position.distanceTo(previous) > 0.2, 'The camera translates as well as rotating')
    }
    const settled = camera.position.clone()
    updateSceneCamera(camera, { ...state, ...getCameraPose(scroll + (scroll === 0 ? 20 : 150), anchors) })
    assert.ok(camera.position.distanceTo(settled) < 0.00001)
    previous = settled
    updateSceneCamera(camera, { ...state, ...getCameraPose(scroll, anchors, true) })
    assert.equal(camera.position.length(), 0, 'Reduced motion disables section travel')
  }
  for (let scroll = 1; scroll <= anchors.contact; scroll++) {
    const before = getCameraPose(scroll - 1, anchors).motion
    const after = getCameraPose(scroll, anchors).motion
    assert.ok(Math.hypot(after.x - before.x, after.y - before.y, after.z - before.z) < 0.003, 'Travel stays continuous through section boundaries')
  }
})

test('intro camera lifts before tilting and arcs into the settled About view', () => {
  const anchors = { about: 1000, projects: 2100, contact: 3200 }
  const early = getCameraPose(150, anchors)
  assert.ok(early.motion.y > 0.005 && early.motion.z < -0.02, 'Early scrolling lifts and advances the camera')
  assert.ok(early.pitch < 0.01, 'The lift starts before the main upward tilt')
  const middle = getCameraPose(500, anchors)
  assert.ok(middle.motion.x > 0.15 && middle.motion.y > 0.1)
  assert.ok(middle.motion.roll > 0.01 && middle.motion.roll < 0.012)
  const settled = getCameraPose(900, anchors)
  assert.deepEqual(settled, getCameraPose(anchors.about, anchors))
  const scrolls = [0, 100, 250, 500, 750, 900, 1000]
  const forward = scrolls.map(scroll => getCameraPose(scroll, anchors))
  const reversed = [...scrolls].reverse().map(scroll => getCameraPose(scroll, anchors)).reverse()
  assert.deepEqual(forward, reversed, 'Reversing scroll retraces the same camera path')
  assert.deepEqual(getCameraPose(500, anchors, true).motion, { roll: 0, x: 0, y: 0, z: 0 })
})
