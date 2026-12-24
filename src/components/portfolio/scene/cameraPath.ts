export type CameraAnchors = { about: number; projects: number; contact: number }

const smoothstep = (value: number) => {
  const progress = Math.min(1, Math.max(0, value))
  return progress ** 3 * (10 + progress * (-15 + progress * 6))
}

export function getCameraPose(scroll: number, anchors: CameraAnchors, reducedMotion = false) {
  const hillsidePose = { pitch: 0, yaw: 0, x: 0, y: 0, z: 0 }
  const stops = [
    { scroll: 0, ...hillsidePose },
    { scroll: anchors.about, pitch: 1.12, yaw: -0.035, x: 0.16, y: 0.08, z: -0.24 },
    { scroll: anchors.projects, pitch: 1.04, yaw: 0.13, x: -0.12, y: 0.12, z: -0.4 },
    { scroll: anchors.contact, ...hillsidePose },
  ]
  let segment = 0
  while (segment < stops.length - 2 && scroll >= stops[segment + 1].scroll) segment++
  const start = stops[segment]
  const end = stops[segment + 1]
  const progress = scroll >= end.scroll ? 1 : (scroll - start.scroll) / Math.max(1, end.scroll - start.scroll)
  const intro = segment === 0
  const enteringContact = segment === stops.length - 2
  const transition = enteringContact && reducedMotion
    ? Number(progress >= 1)
    : smoothstep(intro ? (progress - 0.1) / 0.8 : (progress - 0.28) / 0.62)
  const lift = intro ? smoothstep((progress - 0.04) / 0.46) : transition
  const arc = reducedMotion || transition === 0 || transition === 1 ? 0 : Math.sin(transition * Math.PI) ** 2
  const direction = segment % 2 ? -1 : 1
  return {
    sunVisibility: intro ? 1 : enteringContact ? 0 : 1 - transition,
    night: enteringContact ? transition : 0,
    pitch: start.pitch + (end.pitch - start.pitch) * transition,
    yaw: start.yaw + (end.yaw - start.yaw) * transition + arc * (intro ? 0.04 : 0.014) * direction,
    motion: reducedMotion ? { roll: 0, x: 0, y: 0, z: 0 } : {
      roll: arc === 0 ? 0 : arc * (intro ? 0.011 : 0.008) * direction,
      x: start.x + (end.x - start.x) * transition + arc * (intro ? 0.1 : 0.035) * direction,
      y: start.y + (end.y - start.y) * lift + (intro ? arc * 0.04 : arc * Math.sin(transition * Math.PI * 2) * 0.018),
      z: start.z + (end.z - start.z) * lift - (intro ? arc * 0.04 : 0),
    },
  }
}
