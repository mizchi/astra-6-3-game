// World coordinates are metres on the XZ plane. North is negative Z.
export type Point = { x: number; z: number }
export type Seed = Point & { id: string; bit: number }
export type Island = {
  id: number
  path: Point[]
  seeds: Seed[]
  center: Point
  radius: number
  area: number
  biome: number
  group: number
}
export type Sea = {
  key: number
  islands: Island[]
  links: Map<Island, Island[]>
  taken: Set<string>
  found: number
  next: number
}
export type Change = { island: Island; changed: number; linked: number; fresh: boolean }
export const themes = [
  {
    name: '月白の砂洲',
    title: 'ふたつずつ、すべてが消えた。',
    grass: '#dee9ff',
    leaves: '#a6cbff',
    dark: '#5373be',
    accent: '#fffce3',
  },
  {
    name: '暁の風車丘',
    title: '太陽が風を起こす。',
    grass: '#e6ce59',
    leaves: '#ffc130',
    dark: '#e97624',
    accent: '#ffb72b',
  },
  {
    name: '翡翠の森',
    title: '若葉が空へ手を伸ばす。',
    grass: '#8dda72',
    leaves: '#49c785',
    dark: '#15796e',
    accent: '#3cdf9a',
  },
  {
    name: '琥珀の森',
    title: '木漏れ日が森を黄金に染める。',
    grass: '#e5aa58',
    leaves: '#ff842f',
    dark: '#c74822',
    accent: '#fa893b',
  },
  {
    name: '桜霞の庭',
    title: '風に花びらがこぼれる。',
    grass: '#f2b4ad',
    leaves: '#ff9ec1',
    dark: '#cb4776',
    accent: '#ff6399',
  },
  {
    name: '珊瑚の港',
    title: '陽を宿した花が海を照らす。',
    grass: '#ffc48d',
    leaves: '#fa6559',
    dark: '#c9364f',
    accent: '#ff7769',
  },
  {
    name: '藤の夢',
    title: '枝から星の房が垂れる。',
    grass: '#9fbbdc',
    leaves: '#ba90f9',
    dark: '#6d5ad2',
    accent: '#b396ff',
  },
  {
    name: '虹鯨の庭',
    title: '三色の空に、鯨が帰ってきた。',
    grass: '#7fdfae',
    leaves: '#ff9abb',
    dark: '#197dae',
    accent: '#ffe086',
  },
]
export const names: Record<number, string> = { 1: '陽', 2: '葉', 4: '花' }
export const threadLength = 118
export const length = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
export const along = (a: Point, b: Point, t: number) => ({
  x: a.x + (b.x - a.x) * t,
  z: a.z + (b.z - a.z) * t,
})
export const home: Point = { x: 0, z: 0 }

export function noise(key: number, x: number, z: number) {
  let h = key ^ Math.imul(x, 0x1f1f1f1f) ^ Math.imul(z, 0x41c64e6d)
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d)
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
export function sea(key: number): Sea {
  return { key, islands: [], links: new Map(), taken: new Set(), found: 0, next: 1 }
}
export const regions = [
  { name: 'はじまりの海', favourite: 0, canopy: 2, low: 0x065ea1, high: 0x11c9cc, sky: 0x24a8f7 },
  { name: '夕陽の瀬戸', favourite: 1, canopy: 3, low: 0x554994, high: 0xffad6f, sky: 0xf99070 },
  { name: '翠雨の水道', favourite: 2, canopy: 2, low: 0x064960, high: 0x36db98, sky: 0x4ba9a3 },
  { name: '花霞の沖', favourite: 4, canopy: 4, low: 0x4d6aba, high: 0xeeafdf, sky: 0xc088e6 },
  { name: '群青の淵', favourite: 0, canopy: 6, low: 0x102463, high: 0x4d72ca, sky: 0x3a4982 },
]
// A jittered grid of current centres gives each stretch of water a local climate.
export function regionAt(key: number, p: Point) {
  const x = Math.round(p.x / 168),
    z = Math.round(p.z / 168)
  let d = Infinity,
    index = 0
  for (let i = x - 1; i <= x + 1; i++)
    for (let j = z - 1; j <= z + 1; j++) {
      const center =
        !i && !j
          ? home
          : {
              x: i * 168 + 62 * (noise(key + 88, i, j) - 0.5),
              z: j * 168 + 62 * (noise(key + 89, i, j) - 0.5),
            }
      const delta = length(p, center)
      if (delta >= d) continue
      d = delta
      index = !i && !j ? 0 : 1 + Math.floor(4 * noise(key + 90, i, j))
    }
  return regions[index]
}
export type Reef = Point & { radius: number; seed: number; kind: 'beacon' | 'mill' | 'grove' | 'arch' }
export const chunk = 48
export function reefs(key: number, i: number, j: number): Reef[] {
  if (!i && !j)
    return [
      { x: -17, z: -19, kind: 'mill', radius: 6, seed: 129 },
      { x: 21, z: -28, kind: 'beacon', radius: 7.6, seed: 26 },
      { x: -11, z: -42, kind: 'arch', radius: 5.5, seed: 15 },
      { x: 12, z: 18, kind: 'grove', radius: 4.6, seed: 13 },
    ]
  const roll = (n: number) => noise(key + n, i, j)
  const result: Reef[] = []
  for (let k = 0; k < 2; k++) {
    const x = (i - 0.5 + roll(k + 2) * 0.63 + k * 0.32) * chunk
    const z = (j - 0.5 + roll(k + 6) * 0.87) * chunk
    const radius = 2.1 + roll(k + 8) * 6
    if (Math.hypot(x, z) < 51 || result.some((r) => length(r, { x, z }) < r.radius + radius + 4))
      continue
    const kind = roll(k + 10)
    result.push({
      x,
      z,
      radius,
      seed: Math.floor(roll(k + 12) * 100000),
      kind: kind < 0.15 ? 'beacon' : kind < 0.31 ? 'mill' : kind < 0.5 ? 'arch' : 'grove',
    })
  }
  return result
}

export function seedsNear(s: Sea, p: Point, r: number) {
  const result: Seed[] = []
  const add = (x: number, z: number, bit: number, id: string) => {
    if (length(p, { x, z }) <= r && !s.taken.has(id)) result.push({ x, z, bit, id })
  }
  add(0, -8, 1, 'sun')
  add(-11, -6, 2, 'leaf')
  add(10, -11, 4, 'bloom')
  for (let i = Math.floor((p.x - r) / 16); i <= Math.floor((p.x + r) / 16); i++)
    for (let j = Math.floor((p.z - r) / 16); j <= Math.floor((p.z + r) / 16); j++) {
      const x = (i + 0.18 + 0.64 * noise(s.key + 21, i, j)) * 16,
        z = (j + 0.18 + 0.64 * noise(s.key + 22, i, j)) * 16
      if (Math.hypot(x, z) < 19) continue
      const a = Math.round(x / chunk),
        b = Math.round(z / chunk)
      let blocked = false
      for (let u = a - 1; u <= a + 1; u++)
        for (let v = b - 1; v <= b + 1; v++) {
          if (reefs(s.key, u, v).some((q) => length(q, { x, z }) < q.radius + 2)) blocked = true
        }
      if (!blocked) {
        const fav = regionAt(s.key, { x, z }).favourite
        const bit =
          fav && noise(s.key + 24, i, j) < 0.46 ? fav : 1 << Math.floor(noise(s.key + 23, i, j) * 3)
        add(x, z, bit, i + '/' + j)
      }
    }
  return result
}

export function contains(path: Point[], p: Point) {
  let inner = false
  for (let i = 0, j = path.length - 1; i < path.length; j = i++) {
    const a = path[i],
      b = path[j]
    if (a.z > p.z !== b.z > p.z && p.x < ((b.x - a.x) * (p.z - a.z)) / (b.z - a.z) + a.x) inner = !inner
  }
  return inner
}

export function crossing(a: Point, b: Point, c: Point, d: Point): Point | null {
  const ax = b.x - a.x,
    az = b.z - a.z,
    bx = d.x - c.x,
    bz = d.z - c.z
  const det = ax * bz - az * bx
  if (Math.abs(det) < 1e-8) return null
  const u = ((c.x - a.x) * bz - (c.z - a.z) * bx) / det
  const v = ((c.x - a.x) * az - (c.z - a.z) * ax) / det
  return u >= 0 && u <= 1 && v >= 0 && v <= 1 ? along(a, b, u) : null
}
function linked(a: Island, b: Island) {
  if (length(a.center, b.center) > a.radius + b.radius) return false
  return a.path.some((p, i) =>
    b.path.some((q, j) =>
      crossing(p, a.path[(i + 1) % a.path.length], q, b.path[(j + 1) % b.path.length]),
    ),
  )
}
export function measure(path: Point[]) {
  const center = { x: 0, z: 0 }
  let area = 0
  for (let i = 0; i < path.length; i++) {
    const a = path[i],
      b = path[(i + 1) % path.length]
    center.x += a.x / path.length
    center.z += a.z / path.length
    area += a.x * b.z - a.z * b.x
  }
  return { center, radius: Math.max(...path.map((p) => length(p, center))), area: Math.abs(area) / 2 }
}

// Only crossing coastlines connect. Nested islands remain independent.
// A connected component owns the parity of all its seeds, including distant ones.
export function component(s: Sea, start: Island, visited: Set<Island>) {
  const group = [start]
  visited.add(start)
  for (const island of group) {
    for (const next of s.links.get(island)!) {
      if (visited.has(next)) continue
      visited.add(next)
      group.push(next)
    }
  }
  return group
}

export function resonate(s: Sea) {
  s.links.clear()
  for (const a of s.islands) {
    const near: Island[] = []
    for (const [b, neighbours] of s.links) {
      if (!linked(a, b)) continue
      neighbours.push(a)
      near.push(b)
    }
    s.links.set(a, near)
  }
  const visited = new Set<Island>()
  let changed = 0
  for (const first of s.islands) {
    if (visited.has(first)) continue
    const group = component(s, first, visited)
    let mask = 0
    for (const island of group) for (const seed of island.seeds) mask ^= seed.bit
    for (const island of group) {
      if (island.biome !== -1 && island.biome !== mask) changed++
      island.group = first.id
      island.biome = mask
    }
    s.found |= 1 << mask
  }
  return changed
}

export function weave(s: Sea, path: Point[]): Change | null {
  if (path.length < 3) return null
  const shape = measure(path)
  if (shape.area < 9) return null
  const seeds = seedsNear(s, shape.center, shape.radius + 0.01).filter((p) => contains(path, p))
  const island: Island = { ...shape, path, seeds, id: s.next, group: s.next, biome: -1 }
  if (!seeds.length && !s.islands.some((old) => linked(old, island))) return null
  const before = s.found
  s.next++
  s.islands.push(island)
  for (const seed of seeds) s.taken.add(seed.id)
  const changed = resonate(s)
  return {
    island,
    changed,
    linked: s.islands.filter((i) => i.group === island.group).length,
    fresh: before !== s.found,
  }
}

export function dissolve(s: Sea, island: Island) {
  const at = s.islands.indexOf(island)
  if (at < 0) return
  s.islands.splice(at, 1)
  for (const seed of island.seeds) s.taken.delete(seed.id)
  resonate(s)
}
export function count(s: Sea) {
  return s.found.toString(2).replaceAll('0', '').length
}
