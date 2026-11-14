export type CameraAnchors = { about: number; contact: number }

const smoothstep = (value: number) => {
  const progress = Math.min(1, Math.max(0, value))
  return progress * progress * (3 - 2 * progress)
}

export function getCameraPose(scroll: number, anchors: CameraAnchors) {
  return {
    pitch: 1.12 * smoothstep(scroll / Math.max(1, anchors.about)),
    yaw: 0.16 * smoothstep((scroll - anchors.about) / Math.max(1, anchors.contact - anchors.about)),
  }
}
