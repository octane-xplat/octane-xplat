export interface RingGeometry {
  width: number
  height: number
  radius: number
  thickness: number
  cropX: number
  cropY: number
}

export function ringGeometry(
  width: number,
  height: number,
  thickness: number,
  patternScale: number,
  radius?: number,
): RingGeometry {
  const limit = Math.min(width, height) / 2

  return {
    width,
    height,
    radius:
      Number.isFinite(radius) && radius !== undefined
        ? Math.min(limit, Math.max(0, radius))
        : limit,
    thickness,
    cropX: Math.min(1, width / (140 * patternScale)),
    cropY: Math.min(1, height / (40 * patternScale)),
  }
}
