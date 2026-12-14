import {
  along,
  crossing,
  length,
  measure,
  threadLength,
  weave,
  type Change,
  type Point,
  type Sea,
} from './world.ts'

export type Flight = {
  pos: Point
  heading: number
  moving: boolean
  trail: Point[]
  route: Point[]
  distance: number
  automatic: boolean
}
export function launch(pos: Point): Flight {
  return { pos, heading: 0, moving: false, trail: [pos], route: [], distance: 0, automatic: false }
}
export function cut(f: Flight) {
  f.trail = [f.pos]
  f.distance = 0
  f.route = []
  f.automatic = false
}
export function circle(f: Flight, p: Point) {
  cut(f)
  f.automatic = true
  const a = Math.atan2(f.pos.z - p.z, f.pos.x - p.x)
  for (let i = 0; i <= 64; i++) {
    const angle = a + (i * Math.PI) / 32
    f.route.push({ x: p.x + 6.65 * Math.cos(angle), z: p.z + 6.65 * Math.sin(angle) })
  }
}

function record(f: Flight, s: Sea, onClose: (change: Change | null) => void) {
  const end = f.pos
  const path = f.trail
  const prev = path[path.length - 1]
  const segment = length(prev, end)
  if (segment < 0.48) return
  let back = segment
  for (let i = path.length - 2; i >= 0; i--) {
    const a = path[i],
      b = path[i + 1]
    back += length(a, b)
    if (back < 11) continue
    const point = crossing(prev, end, a, b) ?? (length(end, a) < 1.07 ? a : null)
    if (!point) continue
    const loop = [point, ...path.slice(i + 1)]
    if (measure(loop).area < 9) continue
    const result = weave(s, loop)
    cut(f)
    onClose(result)
    return
  }
  path.push(end)
  f.distance += segment
  while (f.distance > threadLength && path.length > 1) {
    f.distance -= length(path[0], path[1])
    path.shift()
  }
}

export function fly(
  f: Flight,
  s: Sea,
  dt: number,
  dir: Point,
  boost: boolean,
  onClose: (change: Change | null) => void,
) {
  const mag = Math.hypot(dir.x, dir.z)
  if (mag > 0) {
    f.route = []
    f.automatic = false
  }
  f.moving = mag > 0 || f.route.length > 0
  let step = dt * (boost ? 29 : f.automatic ? 18 : 11.5)
  while (step > 0.0001 && (mag > 0 || f.route.length)) {
    const to = mag ? { x: f.pos.x + dir.x, z: f.pos.z + dir.z } : f.route[0]
    const d = length(f.pos, to)
    if (d < 0.0001) {
      f.route.shift()
      continue
    }
    const chunk = Math.min(step, d, 0.32)
    f.heading = Math.atan2(to.x - f.pos.x, f.pos.z - to.z)
    f.pos = along(f.pos, to, chunk / d)
    step -= chunk
    if (!mag && chunk === d) f.route.shift()
    record(f, s, onClose)
  }
  if (!f.route.length) f.automatic = false
}
