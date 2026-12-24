import {
  AnimationMixer, Box3, DoubleSide, Frustum, Group, LoopRepeat, Matrix3, Matrix4,
  Mesh, MeshStandardMaterial, Shape, ShapeGeometry, SkinnedMesh, Vector3, type Material, type Object3D, type Texture,
} from 'three'
import { type GLTF } from 'three/addons/loaders/GLTFLoader.js'
import { foregroundColor } from './scenePalette'
import { GroundedModel } from './GroundedModel'
import { alignForegroundLighting } from './foregroundLighting'
import { getGroundHeight } from './foregroundGround'

export class SceneModels {
  readonly group = new Group()
  private mixer: AnimationMixer | undefined
  private animationRoot: Object3D | undefined
  private resources = new Set<Material>()
  private textures = new Set<Texture>()
  private treeBounds = new Box3()
  private actorBounds: Box3[] = []
  private leafPositions: Vector3[] = []
  private wind = { value: 0 }
  private windStrength = { value: 1 }
  private windMatrices: { mesh: Mesh; inverse: Matrix3 }[] = []
  private foliageMeshes: Mesh[] = []
  private actors: Object3D | undefined
  private tree: Object3D | undefined
  private windTime = 0
  private hoverLeaf: Vector3 | undefined
  private leafTimer = 1.2 + Math.random() * 1.5
  private fallingLeaves: { mesh: Mesh; age: number; origin: Vector3; phase: number }[] = []
  private groundedCharacter: GroundedModel | undefined
  private leafGeometry: ShapeGeometry
  private leafMaterial = new MeshStandardMaterial({ color: '#b48152', emissive: '#704326', emissiveIntensity: 0.3, roughness: 0.95, side: DoubleSide })

  constructor(gltf: GLTF, night = { value: 0 }) {
    this.animationRoot = gltf.scene
    this.mixer = new AnimationMixer(gltf.scene)
    const animation = gltf.animations.find(clip => clip.tracks.some(track => {
      const size = track.getValueSize()
      return track.values.some((value, index) => Math.abs(value - track.values[index % size]) > 0.00001)
    }))
    if (animation) this.mixer.clipAction(animation).setLoop(LoopRepeat, Infinity).play()
    this.mixer.update(0)
    gltf.scene.updateMatrixWorld(true)
    gltf.scene.traverse(object => {
      if (!(object instanceof Mesh)) return
      const materials = Array.isArray(object.material) ? object.material : [object.material]
      for (const material of materials) {
        this.resources.add(material)
        for (const value of Object.values(material)) if (value && typeof value === 'object' && 'isTexture' in value) this.textures.add(value as Texture)
      }
    })
    this.tree = gltf.scene.children.find(child => {
      let found = false
      child.traverse(object => {
        if (object instanceof Mesh && object.name.startsWith('Tree_')) found = true
      })
      return found
    })
    if (!this.tree) throw new Error('The scene has no tree mesh')
    const actorRoots = gltf.scene.children.filter(child => child !== this.tree && !child.type.includes('Camera') && !child.type.includes('Light'))
    const actors = new Group()
    this.group.add(actors, this.tree)
    this.actors = actors
    for (const root of actorRoots) {
      actors.add(root)
      const contacts: Mesh[] = []
      const actorMaterials = new Set<MeshStandardMaterial>()
      let character = false
      root.traverse(object => {
        if (!(object instanceof Mesh)) return
        const materials = Array.isArray(object.material) ? object.material : [object.material]
        for (const material of materials) {
          if (material instanceof MeshStandardMaterial) actorMaterials.add(material)
        }
        if (object instanceof SkinnedMesh) {
          character = true
          contacts.push(object)
        } else if (!Array.isArray(object.material) && object.material.name.startsWith('RB1c_Tire_')) contacts.push(object)
      })
      if (!contacts.length) throw new Error('The foreground model has no ground contacts')
      for (const material of actorMaterials) alignForegroundLighting(material, false, night, !character)
      const placement = this.fitActor(root, character ? 0.92 : 1, character ? 0 : Math.PI / 24 + Math.PI / 90)
      const grounded = new GroundedModel(placement, contacts, character ? 'seat' : 'wheels')
      grounded.group.name = character ? 'Character anchor' : 'Car anchor'
      grounded.anchorAt(character ? -0.6 : -3.2, character ? -5.75 : -4.8)
      if (character) this.groundedCharacter = grounded
    }
    this.fitTree(this.tree)
    const treeContacts: Mesh[] = []
    this.tree.traverse(object => {
      if (object instanceof Mesh && !Array.isArray(object.material) && object.material.name === 'Tree_0Mat') treeContacts.push(object)
    })
    const groundedTree = new GroundedModel(this.tree, treeContacts, 'tree')
    groundedTree.group.name = 'Tree anchor'
    groundedTree.align()
    this.group.updateMatrixWorld(true)
    this.treeBounds.setFromObject(this.tree)
    this.actorBounds = actors.children.map(root => new Box3().setFromObject(root))
    this.group.traverse(object => {
      if (!(object instanceof Mesh)) return
      if (object instanceof SkinnedMesh) {
        object.frustumCulled = false
        return
      }
      const original = Array.isArray(object.material) ? object.material[0] : object.material
      if (!original.name.startsWith('Tree_')) return
      const foliage = original.name === 'Tree_1Mat'
      const material = new MeshStandardMaterial({
        color: foregroundColor,
        map: foliage && 'map' in original ? original.map as Texture : null,
        opacity: original.opacity,
        transparent: original.transparent,
        depthWrite: true,
        alphaTest: foliage ? Math.max(original.alphaTest, 0.23) : original.alphaTest,
        alphaToCoverage: foliage,
        side: foliage ? DoubleSide : original.side,
        roughness: foliage ? 0.95 : 0.8,
        metalness: 0,
      })
      material.onBeforeCompile = shader => {
        shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb = diffuse;')
      }
      material.name = original.name
      object.material = material
      this.resources.add(material)
      this.addWind(object, material, foliage)
      alignForegroundLighting(material, false, night)
      if (foliage) {
        this.foliageMeshes.push(object)
      }
    })
    const shape = new Shape()
    shape.moveTo(-0.024, 0)
    shape.quadraticCurveTo(0, 0.018, 0.028, 0)
    shape.quadraticCurveTo(0, -0.014, -0.024, 0)
    this.leafGeometry = new ShapeGeometry(shape)
    this.prepareGeometry()
  }

  private fitActor(root: Object3D, height: number, yaw: number) {
    const bounds = new Box3().setFromObject(root, true)
    const center = bounds.getCenter(new Vector3())
    const content = new Group()
    content.add(root)
    content.position.set(-center.x, -bounds.min.y, -center.z)
    const placement = new Group()
    this.actors?.add(placement)
    placement.add(content)
    placement.scale.setScalar(height / bounds.getSize(new Vector3()).y)
    placement.rotation.y = yaw
    this.group.updateMatrixWorld(true)
    return placement
  }

  private fitTree(tree: Object3D) {
    const bounds = new Box3().setFromObject(tree)
    const center = bounds.getCenter(new Vector3())
    const content = new Group()
    this.group.add(content)
    content.attach(tree)
    content.position.set(-center.x, -bounds.min.y, -center.z)
    const placement = new Group()
    this.group.add(placement)
    placement.add(content)
    const scale = 3.05 / bounds.getSize(new Vector3()).y
    placement.scale.setScalar(scale)
    placement.position.set(3.2, 0, -5)
  }

  private prepareGeometry() {
    this.group.updateMatrixWorld(true)
    if (this.tree) this.treeBounds.setFromObject(this.tree).expandByScalar(0.1)
    this.actors?.children.forEach((root, index) => this.actorBounds[index].setFromObject(root))
    for (const { mesh, inverse } of this.windMatrices) inverse.setFromMatrix4(mesh.matrixWorld).invert()
    this.leafPositions.length = 0
    for (const mesh of this.foliageMeshes) {
      const positions = mesh.geometry.getAttribute('position')
      const stride = Math.max(1, Math.floor(positions.count / 160))
      for (let index = 0; index < positions.count; index += stride) this.leafPositions.push(new Vector3().fromBufferAttribute(positions, index).applyMatrix4(mesh.matrixWorld))
    }
  }

  private addWind(mesh: Mesh, material: Material, foliage: boolean) {
    const inverse = new Matrix3().setFromMatrix4(mesh.matrixWorld).invert()
    this.windMatrices.push({ mesh, inverse })
    const min = this.treeBounds.min.y
    const height = this.treeBounds.max.y - min
    const compileSilhouette = material.onBeforeCompile
    material.onBeforeCompile = (shader, renderer) => {
      compileSilhouette.call(material, shader, renderer)
      shader.uniforms.uWindTime = this.wind
      shader.uniforms.uWindStrength = this.windStrength
      shader.uniforms.uWindInverse = { value: inverse }
      shader.uniforms.uTreeBase = { value: min }
      shader.uniforms.uTreeHeight = { value: height }
      shader.vertexShader = shader.vertexShader.replace('#include <common>', `
        #include <common>
        uniform float uWindTime;
        uniform float uWindStrength;
        uniform mat3 uWindInverse;
        uniform float uTreeBase;
        uniform float uTreeHeight;
      `).replace('#include <begin_vertex>', `
        #include <begin_vertex>
        vec3 windPosition = (modelMatrix * vec4(transformed, 1.0)).xyz;
        float windWeight = smoothstep(0.12, 1.0, (windPosition.y - uTreeBase) / uTreeHeight);
        float gust = sin(uWindTime * 0.8 + windPosition.x * 0.8) * 0.022;
        float flutter = sin(uWindTime * 2.8 + windPosition.x * 13.0 + windPosition.z * 9.0) * ${foliage ? '0.009' : '0.001'};
        transformed += uWindInverse * vec3((gust + flutter) * windWeight, flutter * windWeight * 0.2, gust * windWeight * 0.3) * uWindStrength;
      `)
    }
    material.customProgramCacheKey = () => foliage ? 'hillside-leaves-wind' : 'hillside-trunk-wind'
  }

  isVisible(frustum: Frustum) {
    return this.actorBounds.some(bounds => frustum.intersectsBox(bounds)) || frustum.intersectsBox(this.treeBounds)
  }

  update(delta: number, reducedMotion: boolean) {
    if (!reducedMotion) {
      this.windTime += delta
      this.wind.value = this.windTime
      const strength = this.hoverLeaf ? 2.8 : 1
      this.windStrength.value += (strength - this.windStrength.value) * (1 - Math.exp(-delta * 6))
      this.leafTimer -= delta
      if (this.leafTimer <= 0) {
        const count = this.hoverLeaf ? 4 + Math.floor(Math.random() * 4) : 3 + Math.floor(Math.random() * 3)
        for (let index = 0; index < count; index++) {
          const canopy = this.leafPositions[Math.floor(Math.random() * this.leafPositions.length)]
          if (!canopy) continue
          const origin = this.hoverLeaf ? canopy.clone().lerp(this.hoverLeaf, 0.65) : canopy
          this.dropLeaf(origin)
        }
        this.leafTimer = this.hoverLeaf ? 0.5 + Math.random() * 0.25 : 3 + Math.random() * 3
      }
      this.mixer?.update(delta)
      this.groundedCharacter?.align()
      this.actors?.children.forEach((root, index) => this.actorBounds[index].setFromObject(root))
    } else {
      this.wind.value = 0
      this.windStrength.value = 0
      this.hoverLeaf = undefined
    }
    for (let index = this.fallingLeaves.length - 1; index >= 0; index--) {
      const leaf = this.fallingLeaves[index]
      leaf.age += delta
      if (reducedMotion || leaf.age > 10 || leaf.mesh.position.y <= getGroundHeight(leaf.mesh.position.x)) {
        this.group.remove(leaf.mesh)
        this.fallingLeaves.splice(index, 1)
        continue
      }
      leaf.mesh.position.copy(leaf.origin)
      leaf.mesh.position.x -= leaf.age * (0.32 + Math.sin(leaf.phase) * 0.1)
      leaf.mesh.position.x += (Math.sin(leaf.age * 1.1 + leaf.phase) - Math.sin(leaf.phase)) * 0.32
      leaf.mesh.position.y -= leaf.age * 0.16 + leaf.age * leaf.age * 0.018
      leaf.mesh.position.y += (Math.sin(leaf.age * 1.8 + leaf.phase) - Math.sin(leaf.phase)) * 0.1
      leaf.mesh.position.z += leaf.age * 0.07 + Math.sin(leaf.age) * Math.cos(leaf.phase) * 0.12
      leaf.mesh.rotation.set(Math.sin(leaf.age * 2 + leaf.phase) * 0.55, Math.sin(leaf.age * 1.4 + leaf.phase) * 0.65, leaf.phase + leaf.age * 1.2)
    }
  }

  updateTreeHover(pointer: { x: number; y: number; active: boolean }, viewProjection: Matrix4) {
    const projected = new Vector3()
    const near = pointer.active ? this.leafPositions.find(position => {
      projected.copy(position).applyMatrix4(viewProjection)
      return projected.z >= -1 && projected.z <= 1 && Math.hypot(projected.x - pointer.x, projected.y - pointer.y) < 0.08
    }) : undefined
    if (near && !this.hoverLeaf) this.leafTimer = Math.min(this.leafTimer, 0.1)
    if (!near && this.hoverLeaf) this.leafTimer = 3 + Math.random() * 4
    this.hoverLeaf = near
  }

  private dropLeaf(origin: Vector3) {
    if (this.fallingLeaves.length >= 48) return
    const mesh = new Mesh(this.leafGeometry, this.leafMaterial)
    mesh.name = 'Falling leaf'
    mesh.position.copy(origin)
    mesh.position.z += 0.06
    mesh.scale.setScalar(1.1 + Math.random() * 0.9)
    this.group.add(mesh)
    this.fallingLeaves.push({ mesh, age: 0, origin: mesh.position.clone(), phase: this.windTime + Math.random() * Math.PI * 2 })
  }

  dispose() {
    this.mixer?.stopAllAction()
    if (this.animationRoot) this.mixer?.uncacheRoot(this.animationRoot)
    for (const material of this.resources) material.dispose()
    for (const texture of this.textures) {
      if (typeof ImageBitmap !== 'undefined' && texture.image instanceof ImageBitmap) texture.image.close()
      texture.dispose()
    }
    this.leafGeometry.dispose()
    this.leafMaterial.dispose()
  }
}
