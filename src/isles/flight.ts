import {
  along,
  crossing,
  contains,
  length,
  measure,
  threadLength,
  weave,
  type Change,
  type Point,
  type Sea,
} from './world.ts'

export const cruise = 3.15
export const ceiling = 8.2

export type Flight = {
  height: number
  vertical: number
  lifted: boolean
  pos: Point
  heading: number
  moving: boolean
  trail: Point[]
  route: Point[]
  distance: number
  automatic: boolean
}
export function launch(pos: Point): Flight {
  return {
    pos,
    height: cruise,
    vertical: 0,
    lifted: false,
    heading: 0,
    moving: false,
    trail: [pos],
    route: [],
    distance: 0,
    automatic: false,
  }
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

// The rim belongs to the updraft too. A flight along a coast stays in the field.
export function inField(s: Sea, p: Point) {
  return s.islands.some((a) => {
    if (!s.links.get(a)?.length || length(a.center, p) > a.radius + 1.4) return false
    return (
      contains(a.path, p) ||
      a.path.some((q, i) => {
        const b = a.path[(i + 1) % a.path.length]
        const dx = b.x - q.x,
          dz = b.z - q.z
        const projection = ((p.x - q.x) * dx + (p.z - q.z) * dz) / (dx * dx + dz * dz || 1)
        return length(p, along(q, b, Math.min(1, Math.max(0, projection)))) < 1.4
      })
    )
  })
}

function rise(f: Flight, s: Sea, dt: number) {
  f.lifted = inField(s, f.pos)
  const gravity = f.lifted ? 30 : -30
  f.vertical = (f.vertical + gravity * dt) / (1 + 2.2 * dt)
  f.height += f.vertical * dt
  if (f.height >= ceiling || f.height <= cruise) {
    f.height = Math.min(ceiling, Math.max(cruise, f.height))
    f.vertical = 0
  }
}

export function fly(
  f: Flight,
  s: Sea,
  dt: number,
  dir: Point,
  boost: boolean,
  onClose?: (change: Change | null) => void,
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
    if (onClose) record(f, s, onClose)
  }
  if (!f.route.length) f.automatic = false
  rise(f, s, dt)
}
