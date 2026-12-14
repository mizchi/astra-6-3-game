import * as T from 'three'
import { Batch, mix, type Paint, type Point as V } from '../landscape.ts'
import { random } from '../game.ts'
import { contains, themes, type Point, type Island, type Reef } from './world.ts'

const tau = 2 * Math.PI
const stone = '#565f78',
  white = '#fff9db',
  roof = '#ec4c32',
  wood = '#795143'
export function spindle(
  b: Batch,
  x: number,
  y: number,
  z: number,
  r: number,
  h: number,
  t: number,
  c: Paint,
  n = 9,
  depth = 1,
) {
  function ring(i: number, u: number): V {
    return [
      x + (u ? t : r) * Math.cos((i * tau) / n),
      y + h * u,
      z + (u ? t : r) * Math.sin((i * tau) / n) * depth,
    ]
  }
  for (let i = 0; i < n; i++) {
    const light = 0.5 + 0.5 * Math.cos((i * tau) / n + 1.2)
    const a = ring(i, 0),
      d = ring(i + 1, 0),
      e = ring(i + 1, 1),
      f = ring(i, 1)
    b.quad(a, d, e, f, mix(c, '#252653', light * 0.43))
    if (t) b.tri([x, y + h, z], f, e, mix(c, white, 0.12))
    if (r) b.tri([x, y, z], a, d, mix(c, stone, 0.54))
  }
}
export function orb(b: Batch, x: number, y: number, z: number, r: number, c: Paint, depth = 1, h = 1) {
  spindle(b, x, y - r * 0.8 * h, z, r * 0.47, r * h * 0.7, r, c, 7, depth)
  spindle(b, x, y - r * 0.1 * h, z, r, r * h * 0.65, r * 0.73, mix(c, white, 0.1), 7, depth)
  spindle(b, x, y + r * 0.55 * h, z, r * 0.73, r * h * 0.27, r * 0.24, mix(c, white, 0.27), 7, depth)
}
function shade(b: Batch, x: number, y: number, z: number, r: number, c: Paint) {
  for (let i = 0; i < 8; i++) {
    const pt = (j: number): V => [
      x + Math.cos((tau * j) / 8) * r,
      y + 0.023,
      z + Math.sin((tau * j) / 8) * r * 0.69,
    ]
    b.tri([x, y + 0.023, z], pt(i), pt(i + 1), c)
  }
}
function tree(b: Batch, x: number, y: number, z: number, h: number, index: number, rand: () => number) {
  const p = themes[index]
  const col = mix(p.leaves, p.dark, rand() * 0.55)
  shade(b, x + h * 0.13, y, z + h * 0.045, h * 0.29, mix(p.grass, '#184b63', 0.39))
  spindle(b, x, y, z, h * 0.057, h * 0.72, h * 0.027, wood, 5)
  if (index === 2 && rand() < 0.63) {
    for (let i = 0; i < 3; i++)
      spindle(
        b,
        x,
        y + h * (0.18 + i * 0.21),
        z,
        h * (0.27 - i * 0.041),
        h * 0.5,
        0,
        mix(col, '#d8ff86', i * 0.11),
        7,
      )
  } else if (index === 0) {
    spindle(b, x, y, z, h * 0.23, h * 0.8, h * 0.16, '#77bbee', 6)
    spindle(b, x, y + h * 0.8, z, h * 0.16, h * 0.32, 0, '#faf3ff', 6)
  } else {
    const hue = index === 7 ? themes[1 + Math.floor(rand() * 6)].leaves : col
    orb(b, x, y + h * 0.8, z, h * 0.38, hue, 1.03, 1)
    orb(b, x - h * 0.25, y + h * 0.61, z + h * 0.12, h * 0.21, hue)
    orb(b, x + h * 0.23, y + h * 0.68, z - h * 0.09, h * 0.25, mix(hue, white, 0.12))
    if (index === 6)
      for (let j = 0; j < 6; j++)
        spindle(
          b,
          x + h * 0.3 * Math.sin(j),
          y + h * 0.4,
          z + h * 0.3 * Math.cos(j),
          0.025,
          h * 0.37,
          0.16,
          '#b589ef',
          5,
        )
  }
}
function house(b: Batch, x: number, y: number, z: number, k: number) {
  b.box(x, y, z, 1.8 * k, k, 1.45 * k, white)
  b.box(x, y, z + 0.74 * k, 0.39 * k, 0.68 * k, 0.035, wood)
  for (const d of [-1, 1]) {
    b.box(x + d * 0.56 * k, y + 0.46 * k, z + 0.73 * k, 0.3 * k, 0.32 * k, 0.06, '#366082')
    b.tri(
      [x - 1.01 * k, y + k, z + d * 0.76 * k],
      [x, y + 1.74 * k, z + d * 0.76 * k],
      [x + 1.01 * k, y + k, z + d * 0.76 * k],
      roof,
    )
    b.quad(
      [x + d * 1.13 * k, y + 0.97 * k, z - 0.91 * k],
      [x + d * 1.13 * k, y + 0.97 * k, z + 0.91 * k],
      [x, y + 1.76 * k, z + 0.91 * k],
      [x, y + 1.76 * k, z - 0.91 * k],
      d > 0 ? '#be3b36' : '#ff7047',
    )
  }
  b.box(x + 0.61 * k, y + k, z - 0.3 * k, 0.26 * k, 0.83 * k, 0.24 * k, white)
}

function tower(root: T.Group, b: Batch, x: number, y: number, z: number, k: number, mill: boolean) {
  const h = k * (mill ? 3.5 : 4.6)
  spindle(b, x, y, z, k * 1.04, h, k * 0.63, white, 12)
  if (!mill)
    for (const u of [0.1, 0.55])
      spindle(b, x, y + h * u, z, k * (1.06 - u * 0.41), h * 0.17, k * (0.99 - u * 0.41), roof, 12)
  for (const u of [0.24, 0.54, 0.78])
    b.box(x, y + h * u, z + k * (1.05 - 0.41 * u), k * 0.17, k * 0.35, 0.13, stone)
  spindle(b, x, y + h, z, k * 0.91, k * 0.21, k * 0.91, wood)
  spindle(b, x, y + h + 0.2 * k, z, k * 0.64, k * 0.69, k * 0.64, mill ? white : '#ffdd71', 12)
  spindle(b, x, y + h + 0.89 * k, z, k * 0.96, k * 0.86, 0, roof, 12)
  spindle(b, x, y + h + 1.74 * k, z, k * 0.09, k * 0.7, k * 0.045, wood)
  b.tri(
    [x, y + h + k * 2.44, z],
    [x, y + h + k * 2.04, z],
    [x - k * 1.11, y + h + 2.28 * k, z],
    '#ff534a',
  )
  if (!mill) {
    for (let i = 0; i < 8; i++)
      spindle(
        b,
        x + Math.cos((i * tau) / 8) * k * 0.65,
        y + h + 0.09 * k,
        z + Math.sin((i * tau) / 8) * k * 0.65,
        0.039,
        0.88 * k,
        0.039,
        stone,
        4,
      )
    return
  }
  const sails = new Batch()
  for (let j = 0; j < 4; j++) {
    const point = (u: number, v: number, w = 0): V => [
      u * Math.cos((j * tau) / 4) - v * Math.sin((j * tau) / 4),
      u * Math.sin((j * tau) / 4) + v * Math.cos((j * tau) / 4),
      w,
    ]
    sails.quad(point(0, 0.055), point(2.68, 0.055), point(2.68, -0.06), point(0, -0.06), wood)
    sails.quad(
      point(0.61, 0.045, 0.035),
      point(0.83, -0.48, 0.035),
      point(2.61, -0.51, 0.035),
      point(2.61, 0.045, 0.035),
      '#fff8d5',
    )
    sails.quad(
      point(2.16, 0.045, 0.05),
      point(2.16, -0.51, 0.05),
      point(2.32, -0.51, 0.05),
      point(2.32, 0.045, 0.05),
      roof,
    )
  }
  orb(sails, 0, 0, 0.1, 0.24, wood)
  const rotor = sails.mesh()
  rotor.name = 'rotor'
  rotor.position.set(x, y + h + 0.28 * k, z + 1.12 * k)
  rotor.rotation.z = 0.58
  rotor.scale.setScalar(k)
  root.add(rotor)
}

function shore(
  b: Batch,
  base: Point[],
  levels: [number, number, Paint][],
  origin: Point = { x: 0, z: 0 },
) {
  const point = (p: Point, i: number): V => [
    origin.x + (p.x - origin.x) * levels[i][0],
    levels[i][1],
    origin.z + (p.z - origin.z) * levels[i][0],
  ]
  for (let j = 0; j < base.length; j++) {
    const q = base[j],
      r = base[(j + 1) % base.length]
    for (let i = 1; i < levels.length; i++) {
      const c = levels[i][2]
      const paint =
        levels[i][1] - levels[i - 1][1] > 0.34 ? mix(c, '#354679', 0.16 + 0.14 * Math.sin(j * 1.14)) : c
      b.quad(point(q, i - 1), point(r, i - 1), point(r, i), point(q, i), paint)
    }
  }
}
export function reef(r: Reef, canopy: number) {
  const root = new T.Group(),
    b = new Batch(),
    rand = random(r.seed),
    radius = r.radius
  root.position.set(r.x, 0, r.z)
  const h = 0.6 + radius * 0.18
  const base = Array.from({ length: 22 }, (_, i) => {
    const d = radius * (0.9 + rand() * 0.24)
    return { x: d * Math.sin((i * tau) / 22), z: d * 0.83 * Math.cos((i * tau) / 22) }
  })
  shore(b, base, [
    [1.38, 0.016, 'white'],
    [1.29, 0.021, '#a6fff6'],
    [1.08, 0.038, '#53e7d9'],
    [1.015, 0.049, '#f8ffff'],
    [0.86, 0.34, '#ffe2a0'],
    [0.78, h - 0.19, '#bd9980'],
    [0.74, h, '#83ba50'],
  ])
  for (let i = 0; i < base.length; i++) {
    const a = base[i],
      d = base[(i + 1) % base.length]
    b.tri(
      [0, h, 0],
      [a.x * 0.74, h, a.z * 0.74],
      [d.x * 0.74, h, d.z * 0.74],
      i % 2 ? '#b6dd64' : '#b4df68',
    )
    if (rand() < 0.45) {
      const w = 0.23 + rand() * 0.66
      orb(b, a.x, 0.15, a.z, w, '#76778d', 0.81, 1.1)
    }
    if (rand() < 0.4)
      tree(
        b,
        a.x * 0.61,
        h,
        a.z * 0.61,
        (0.21 + rand() * 0.35) * radius,
        rand() > 0.18 ? canopy : 3,
        rand,
      )
  }
  const k = radius / 5
  if (r.kind === 'mill' || r.kind === 'beacon') {
    tower(root, b, 0, h, 0, k, r.kind === 'mill')
    house(b, -k * 1.83, h, k * 0.9, k * 0.69)
    house(b, k * 1.6, h, k * 0.62, k * 0.55)
  } else if (r.kind === 'arch') {
    for (const d of [-1, 1]) {
      spindle(b, d * k * 1.6, h, 0, k * 0.65, k * 3, k * 0.52, '#d6cba3', 6)
      b.box(d * k * 1.6, h + 2.82 * k, 0, 1.32 * k, 0.42 * k, 1.22 * k, stone)
    }
    b.box(0, h + k * 3.11, 0, k * 5.3, k * 0.62, k * 1.25, '#d6cba3')
    b.box(0, h + k * 3.73, 0, k * 5.45, k * 0.21, k * 1.42, '#8aaf56')
    orb(b, 0, h + 4.33 * k, 0, k * 0.52, '#ffd948')
  } else {
    for (let j = 0; j < 8; j++)
      tree(
        b,
        (rand() - 0.5) * radius * 0.7,
        h,
        (rand() - 0.5) * radius * 0.57,
        (0.41 + rand() * 0.54) * radius,
        r.seed % 3 === 0 ? 4 : canopy,
        rand,
      )
  }
  root.add(b.mesh())
  return root
}

export function garden(island: Island) {
  const root = new T.Group(),
    b = new Batch(),
    rand = random(island.id * 2771)
  const p = themes[island.biome],
    o = island.center
  root.position.set(o.x, 0, o.z)
  const path = island.path.map((q) => ({ x: q.x - o.x, z: q.z - o.z }))
  const base = 0.69 + (island.id % 19) * 0.033
  const outline = path.map((q) => new T.Vector2(q.x, q.z))
  const tris = T.ShapeUtils.triangulateShape(outline, [])
  for (const tri of tris) {
    const [a, d, e] = tri.map((i) => path[i])
    b.tri([a.x, base, a.z], [d.x, base, d.z], [e.x, base, e.z], mix(p.grass, white, rand() * 0.078))
  }
  for (let j = 0; j < path.length; j++) {
    const q = path[j],
      r = path[(j + 1) % path.length]
    b.quad(
      [q.x, 0, q.z],
      [q.x, base, q.z],
      [r.x, base, r.z],
      [r.x, 0, r.z],
      mix('#ffd996', '#bd8b79', rand() * 0.38),
    )
    const dx = r.x - q.x,
      dz = r.z - q.z,
      len = Math.hypot(dx, dz) || 1
    const width = 0.14 / len
    b.quad(
      [q.x - dz * width, base + 0.03, q.z + dx * width],
      [q.x + dz * width, base + 0.03, q.z - dx * width],
      [r.x + dz * width, base + 0.03, r.z - dx * width],
      [r.x - dz * width, base + 0.03, r.z + dx * width],
      '#fff6c3',
    )
  }
  const spread = island.radius
  const keySpot = island.seeds[0] ?? o
  const main = { x: keySpot.x - o.x, z: keySpot.z - o.z }
  if (contains(path, main)) {
    if (island.biome === 1 || island.biome === 5)
      tower(root, b, main.x, base, main.z, 0.87, island.biome === 1)
    else tree(b, main.x, base, main.z, 4.7, island.biome, rand)
  }
  for (let j = 0; j < Math.min(550, spread * spread * 2.6); j++) {
    const x = (rand() - 0.5) * spread * 2,
      z = (rand() - 0.5) * spread * 2
    if (!contains(path, { x, z }) || Math.hypot(x - main.x, z - main.z) < 1.34) continue
    if (rand() < 0.22) tree(b, x, base, z, 1.45 + rand() * 2.03, island.biome, rand)
    else orb(b, x, base + 0.09, z, 0.09 + rand() * 0.17, rand() < 0.37 ? white : p.accent)
  }
  root.add(b.mesh())
  return root
}
