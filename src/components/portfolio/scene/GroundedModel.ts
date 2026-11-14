import { Box3, Group, Mesh, Vector2, Vector3, type Object3D } from 'three'
import { getGroundHeight } from './foregroundGround'

type Contact = { mesh: Mesh; index: number; position: Vector3 }
type Grounding = 'tree' | 'seat' | 'wheels'

export class GroundedModel {
  readonly group = new Group()
  private contacts: Contact[]
  private grounding: Grounding
  private anchor = new Vector2()
  private point = new Vector3()

  constructor(root: Object3D, meshes: Mesh[], grounding: Grounding) {
    this.grounding = grounding
    root.parent?.updateWorldMatrix(true, false)
    root.updateMatrixWorld(true)
    const samples: Contact[] = []
    for (const mesh of meshes) {
      const positions = mesh.geometry.getAttribute('position')
      for (let index = 0; index < positions.count; index++) {
        const position = mesh.getVertexPosition(index, new Vector3()).applyMatrix4(mesh.matrixWorld)
        samples.push({ mesh, index, position })
      }
    }
    if (!samples.length) throw new Error('The model has no ground contacts')
    if (grounding === 'seat') {
      const hips = root.getObjectsByProperty('type', 'Bone').find(bone => bone.name.endsWith('Hips'))
      if (!hips) throw new Error('The character has no pelvis anchor')
      const pelvis = hips.getWorldPosition(new Vector3())
      const radius = new Box3().setFromObject(root, true).getSize(new Vector3()).y * 0.28
      const seat = samples.filter(sample => sample.mesh.name.includes('Pants') && sample.position.y < pelvis.y && Math.hypot(sample.position.x - pelvis.x, sample.position.z - pelvis.z) < radius)
      if (!seat.length) throw new Error('The character has no seated contact point')
      this.contacts = [seat.reduce((lowest, sample) => sample.position.y < lowest.position.y ? sample : lowest)]
    } else if (grounding === 'wheels') {
      this.contacts = meshes.map(mesh => samples.filter(sample => sample.mesh === mesh).reduce((lowest, sample) => sample.position.y < lowest.position.y ? sample : lowest))
    } else {
      const bottom = Math.min(...samples.map(sample => sample.position.y))
      const top = Math.max(...samples.map(sample => sample.position.y))
      this.contacts = samples.filter(sample => sample.position.y <= bottom + (top - bottom) * 0.04)
    }
    root.parent?.add(this.group)
    this.group.add(root)
  }

  anchorAt(x: number, z: number) {
    this.anchor.set(x, z)
    this.group.updateMatrixWorld(true)
    const center = new Vector3()
    for (const contact of this.contacts) center.add(contact.mesh.getVertexPosition(contact.index, this.point).applyMatrix4(contact.mesh.matrixWorld))
    center.divideScalar(this.contacts.length)
    this.translate(x - center.x, 0, z - center.z)
    this.align()
  }

  align() {
    this.group.updateMatrixWorld(true)
    if (this.grounding === 'seat') {
      const contact = this.contacts[0]
      contact.mesh.getVertexPosition(contact.index, this.point).applyMatrix4(contact.mesh.matrixWorld)
      this.translate(this.anchor.x - this.point.x, getGroundHeight(this.anchor.x) - 0.003 - this.point.y, this.anchor.y - this.point.z)
      return
    }
    let adjustment = -Infinity
    for (const { mesh, index } of this.contacts) {
      mesh.getVertexPosition(index, this.point).applyMatrix4(mesh.matrixWorld)
      adjustment = Math.max(adjustment, getGroundHeight(this.point.x) - this.point.y)
    }
    if (Number.isFinite(adjustment)) this.translate(0, adjustment, 0)
  }

  private translate(x: number, y: number, z: number) {
    const parent = this.group.parent
    if (!parent || Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) < 1e-8) return
    const position = this.group.getWorldPosition(new Vector3()).add(new Vector3(x, y, z))
    this.group.position.copy(parent.worldToLocal(position))
    this.group.updateMatrixWorld(true)
  }
}
