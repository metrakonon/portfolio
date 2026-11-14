export function getSceneFrame(width: number, height: number) {
  const scale = Math.min(width / 1600, height / 1000)
  return {
    scale,
    focal: scale * 900,
    originX: width / 2,
    originY: height * 0.84 - scale * 320,
  }
}

export function getScenePitch(pitch: number, width: number, height: number) {
  const frame = getSceneFrame(width, height)
  return Math.atan(Math.tan(pitch) * height / (frame.scale * 1000))
}
