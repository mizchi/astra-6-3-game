import * as T from 'three'
import { center, random, rampLength, rampY, ringHeight, type Run, type Marker } from './game.ts'
import { Batch, mix, palettes, type Point, type Palette } from './landscape.ts'

const ink = '#0a2049',
  fire = '#ff4314',
  ice = '#04deff',
  yellow = '#ffde0d'
const tau = Math.PI * 2

function shadow(b: Batch, x: number, z: number, r: number, h: number, p: Palette) {
  const k = 0.025
  b.tri([x - r, k, z - r * 0.45], [x + r, k, z + r * 0.55], [x - h * 0.95, k, z + h * 0.38], p.shadow)
  b.tri([x, k, z - r * 0.8], [x + r, k, z + r * 0.55], [x - r, k, z + r * 0.75], p.shadow)
}
function pine(b: Batch, x: number, y: number, z: number, h: number, rand: () => number, far = false) {
  const w = h * (0.16 + 0.05 * rand())
  if (!far) b.box(x, y, z, w * 0.26, h * 0.45, w * 0.26, '#283459')
  const layers = far ? 3 : 5
  const edges = far ? 5 : 10
  const rot = rand() * tau
  for (let i = 0; i < layers; i++) {
    const f = i / layers
    const size = w * (1 - 0.84 * f)
    const base = y + h * (0.1 + f * 0.8)
    const top = i === layers - 1 ? y + h : base + h * (0.36 - 0.09 * f)
    const ring: Point[] = [],
      snow: Point[] = []
    for (let j = 0; j < edges; j++) {
      const t = rot + (j * tau) / edges + i
      const r = size * (0.85 + rand() * 0.2) * (j % 2 && !far ? 0.76 : 1)
      const dx = Math.sin(t) * r,
        dz = Math.cos(t) * r
      const level = base + rand() * h * 0.035
      ring.push([x + dx, level, z + dz])
      snow.push([x + dx * 0.93, level + (top - base) * (0.17 + rand() * 0.19), z + dz * 0.93])
    }
    for (let j = 0; j < edges; j++) {
      const n = (j + 1) % edges
      const shade = ring[j][0] > x
      b.tri(ring[j], ring[n], [x, top, z], shade ? '#195176' : '#09254e')
      if (!far) {
        b.tri(
          snow[j],
          snow[n],
          [x, top + 0.04 * h, z],
          shade ? (j % 2 ? '#e6f5ff' : '#ffffff') : j % 2 ? '#739cce' : '#a3c6e8',
        )
      }
    }
  }
}
function rock(b: Batch, x: number, y: number, z: number, r: number, rand: () => number) {
  const ring: Point[] = [],
    cap: Point[] = []
  for (let j = 0; j < 8; j++) {
    const dx = r * Math.sin((j * tau) / 8),
      dz = r * Math.cos((j * tau) / 8)
    ring.push([x + dx, y - 0.15, z + dz])
    cap.push([x + dx * 0.78, y + r * (0.4 + rand() * 0.42), z + dz * 0.74])
  }
  for (let j = 0; j < 8; j++) {
    const n = (j + 1) % 8
    b.quad(ring[j], ring[n], cap[n], cap[j], j <= 3 ? '#4a6a99' : '#1e3863')
    b.tri(cap[j], cap[n], [x, y + r, z], j < 3 ? '#eaf6ff' : '#adccf1')
  }
}

function gate(b: Batch, x: number, z: number, dir: number) {
  b.box(x, 0, z, 0.095, 5.25, 0.09, ink)
  const f = (u: number, y: number): Point => [x + dir * u, y, z + 0.14 * u]
  b.quad(f(0, 0.55), f(1, 1.1), f(1, 4.4), f(0, 4.8), fire)
  b.quad(f(0, 4.8), f(1, 4.4), f(1, 4.85), f(0, 5.24), ink)
  for (let j = 0; j < 3; j++) {
    const h = 1.25 + j * 0.86
    const v = (u: number, t: number): Point => [x + dir * u, h + t, z + 0.14 * u + 0.02]
    b.quad(v(0.12, 0.4), v(0.83, 0.8), v(0.83, 0.53), v(0.12, 0.15), 'white')
    b.quad(v(0.12, 0.4), v(0.83, 0), v(0.83, -0.26), v(0.12, 0.15), 'white')
  }
  b.box(x, 0, z, 0.25, 0.68, 0.26, ink)
  b.box(x, 0.48, z, 0.26, 0.15, 0.27, yellow)
}
function skyRing(b: Batch, m: Marker) {
  const point = (i: number, w: number, z: number): Point => [
    m.x + (m.radius + w) * Math.cos((i * tau) / 48),
    ringHeight + (m.radius + w) * Math.sin((i * tau) / 48),
    -m.s + z,
  ]
  for (let i = 0; i < 48; i++) {
    b.quad(
      point(i, 0, 0.12),
      point(i + 1, 0, 0.12),
      point(i + 1, 0.19, 0.12),
      point(i, 0.19, 0.12),
      i % 6 === 0 ? 'white' : yellow,
    )
    b.quad(
      point(i, 0, 0.12),
      point(i + 1, 0, 0.12),
      point(i + 1, 0, -0.24),
      point(i, 0, -0.24),
      '#ff7f00',
    )
    b.quad(
      point(i, 0.19, 0.12),
      point(i + 1, 0.19, 0.12),
      point(i + 1, 0.26, 0.1),
      point(i, 0.26, 0.1),
      '#ff7f00',
    )
    if (i % 12 < 8)
      b.quad(
        point(i, 0.32, 0.12),
        point(i + 1, 0.32, 0.12),
        point(i + 1, 0.4, 0.12),
        point(i, 0.4, 0.12),
        ice,
      )
    if (i % 12 === 0)
      b.tri(point(i - 1, 0.46, 0.13), point(i + 1, 0.46, 0.13), point(i, 0.95, 0.13), yellow)
  }
}
function ramp(b: Batch, m: Marker) {
  const x = m.x,
    z = -m.s,
    w = m.radius
  const v = (a: number, t: number, h = 0): Point => [x + a, rampY(t) + h, z + rampLength * (1 - t)]
  for (let j = 0; j < 16; j++) {
    const t = j / 16,
      k = (j + 1) / 16
    b.quad(v(-w, t, 0.02), v(w, t, 0.02), v(w, k, 0.02), v(-w, k, 0.02), j === 15 ? ice : '#1863c5')
    for (const dir of [-1, 1]) {
      const e = dir * w
      b.quad(
        v(e, t, 0.04),
        v(e, k, 0.04),
        v(e * 0.9, k, 0.04),
        v(e * 0.9, t, 0.04),
        j % 4 < 2 ? 'white' : ice,
      )
      b.quad(v(e, t), v(e, k), v(e, k, -rampY(k)), v(e, t, -rampY(t)), ink)
    }
  }
  for (let j = 0; j < 3; j++) {
    const k = 0.12 + 0.29 * j
    for (const d of [-2, 2])
      b.quad(v(d, k, 0.045), v(d, k + 0.09, 0.045), v(0, k + 0.23, 0.045), v(0, k + 0.14, 0.045), yellow)
  }
}
function log(b: Batch, m: Marker) {
  const z = -m.s
  b.box(m.x, 0, z, 2 * m.radius, 0.84, 0.72, ink)
  for (let x = m.x - m.radius; x < m.x + m.radius - 0.6; x += 0.84) {
    b.quad(
      [x, 0.14, z + 0.37],
      [x + 0.45, 0.14, z + 0.37],
      [x + 0.82, 0.8, z + 0.37],
      [x + 0.37, 0.8, z + 0.37],
      fire,
    )
  }
  b.box(m.x, 0.83, z, 2 * m.radius, 0.12, 0.74, yellow)
}

function lift(b: Batch, s: number, x: number) {
  function cablePoint(u: number, l: number): Point {
    return [x + u, 12 + 0.1 * u + 0.003 * u * u, -s + 0.33 * u + l]
  }
  for (const l of [-1, 1]) {
    for (let i = -90; i < 90; i += 6) {
      const a = cablePoint(i, l),
        d = cablePoint(i + 6, l)
      b.quad(a, d, [d[0], d[1] + 0.055, d[2]], [a[0], a[1] + 0.055, a[2]], ink)
    }
    for (let i = -75 + 7 * l; i < 84; i += 31) {
      const [a, h, z] = cablePoint(i, l)
      b.box(a, h - 1, z, 0.09, 1, 0.09, ink)
      b.box(a, h - 2.8, z, 2, 1.9, 1.65, fire)
      b.box(a, h - 2.08, z, 2.05, 0.95, 1.69, ink)
      b.box(a - 0.35, h - 2, z + 0.85, 0.92, 0.73, 0.03, '#4177a4')
      b.box(a + 0.53, h - 2, z + 0.85, 0.71, 0.73, 0.03, '#4177a4')
      b.box(a, h - 0.99, z, 2.15, 0.14, 1.7, '#effaff')
    }
  }
  for (const sign of [-1, 1]) {
    const [a, h, z] = cablePoint(sign * 24, 0)
    b.box(a, 0, z, 0.64, h, 0.64, '#466085')
    b.box(a, h - 0.3, z, 0.75, 0.28, 4, ink)
  }
}

function finish(b: Batch, x: number, s: number) {
  const z = -s
  for (const sign of [-1, 1]) {
    b.box(x + sign * 11, 0, z, 1, 9, 1, fire)
    b.box(x + sign * 11, 0, z, 1.2, 2.5, 1.2, ink)
  }
  b.box(x, 7.3, z, 23, 2, 0.9, ink)
  for (let i = -11; i < 11; i++)
    for (let j = 0; j < 2; j++)
      if ((i + j) % 2 === 0) {
        b.box(x + i + 0.5, 7.3 + j, z + 0.45, 1, 1, 0.1, 'white')
        b.box(x + i + 0.5, 0.02, z + j, 1, 0.02, 1, ink)
      }
}

function stretch(r: Run, start: number) {
  const c = r.course
  const p = palettes[c.light]
  const b = new Batch(),
    floor = new Batch(),
    items = new Batch()
  const rand = random(c.seed + start)
  const end = start + 60
  for (let s = start; s < end; s += 5) {
    const a = center(c, s),
      d = center(c, s + 5)
    const ground = (u: number, v: number): Point => [v ? d + u : a + u, 0, -s - 5 * v]
    floor.quad(ground(-15, 0), ground(-15, 1), ground(15, 1), ground(15, 0), p.snow)
    for (let i = 0; i < 12; i++) {
      const x = (rand() - 0.5) * 26 + a,
        z = -s + rand() * 5
      const w = rand() * 0.42
      floor.tri(
        [x, 0.009, z],
        [x + w, 0.009, z - 0.6],
        [x + 0.45, 0.009, z - 1 - rand() * 4],
        mix(p.trail, p.snow, rand() * 0.65),
      )
    }
    for (const dir of [-1, 1]) {
      const edge = dir * 11.9
      const px = a + edge
      const fence = (t: number, h: number): Point => [px + (d - a) * t, h, -s - 5 * t]
      if (Math.floor(s / 45) % 3 !== 1) {
        b.box(px, 0, -s, 0.13, 1.35, 0.14, fire)
        b.box(px, 1.2, -s, 0.15, 0.15, 0.15, 'white')
        for (const h of [0.48, 1])
          b.quad(fence(0, h), fence(1, h), fence(1, h + 0.09), fence(0, h + 0.09), fire)
        if (s % 15 === 0) {
          b.quad(fence(0, 0.15), fence(1, 0.15), fence(1, 1.12), fence(0, 1.12), ink)
          for (let j = 0; j < 5; j++) {
            const v = (t: number, h: number): Point => {
              const p = fence(t, h)
              p[0] -= dir * 0.03
              return p
            }
            b.quad(
              v(j * 0.2, 0.25),
              v(j * 0.2 + 0.09, 0.25),
              v(j * 0.2 + 0.17, 1),
              v(j * 0.2 + 0.08, 1),
              'white',
            )
          }
        }
      }
      const ridge = (t: number, w: number, h: number): Point => [
        t ? d + w * dir : a + w * dir,
        h,
        -s - t * 5,
      ]
      const hill = (s: number) => 4 + 2 * Math.sin(s * 0.04) + Math.sin(s * 0.22)
      for (const [near, far, k, y] of [
        [12, 21, 0, 1],
        [21, 47, 1, 2.1],
        [47, 100, 2.1, 2.3],
      ]) {
        const u = ridge(0, near, k * hill(s)),
          v = ridge(1, near, k * hill(s + 5))
        const m = ridge(0, far, y * hill(s)),
          n = ridge(1, far, y * hill(s + 5))
        b.tri(u, v, n, dir === -1 ? '#eff8ff' : '#a9c6ee')
        b.tri(u, m, n, dir === -1 ? '#d5e7f9' : '#93b9ed')
      }
      for (let i = 0; i < 4; i++) {
        const dx = 13 + rand() * (i ? 23 : 3)
        const x = a + dir * dx,
          z = -s - rand() * 4
        const y = (dx > 21 ? 1 + (dx - 21) * 0.04 : (dx - 12) / 9) * hill(s) - 0.44
        const h = 4 + rand() * 9
        if (i === 0) {
          shadow(floor, x, z, 1.7, h, p)
          if (rand() < 0.3) rock(b, x, y, z, 1.55 + rand() * 2, rand)
          else pine(b, x, y, z, h, rand)
        } else pine(b, x, y, z, h, rand, dx > 25)
      }
    }
  }
  for (const m of r.markers) {
    if (m.s < start || m.s >= end) continue
    const x = m.x,
      z = -m.s
    switch (m.kind) {
      case 'gate':
        for (const dir of [-1, 1]) {
          gate(items, x + dir * m.radius, z, dir)
          shadow(floor, x + dir * m.radius, z, 0.4, 4, p)
        }
        break
      case 'ramp':
        ramp(items, m)
        break
      case 'ring':
        skyRing(items, m)
        break
      case 'log':
        log(items, m)
        break
      case 'pine': {
        pine(b, x, 0, z, 6.8, rand)
        items.box(x, 0, z, 0.82, 0.98, 0.82, fire)
        shadow(floor, x, z, 1.5, 7, p)
        break
      }
      case 'rock':
        rock(b, x, 0, z, m.radius, rand)
        shadow(floor, x, z, m.radius, 2, p)
        break
    }
  }
  if ((start + 60) % 360 === 120) lift(b, start + 26, center(c, start + 26))
  if (c.length >= start && c.length < end) finish(items, center(c, c.length), c.length)
  const group = new T.Group()
  group.add(floor.mesh(), b.mesh(true, p.tint), items.mesh())
  return group
}

function token() {
  const b = new Batch()
  const point = (j: number, r: number, z: number): Point => [
    Math.cos((j * tau) / 6) * r,
    Math.sin((j * tau) / 6) * r,
    z,
  ]
  for (let j = 0; j < 6; j++) {
    b.tri(point(j, 0.53, 0), point(j + 1, 0.53, 0), [0, 0, 0], '#ff930b')
    b.quad(
      point(j, 0.55, 0),
      point(j + 1, 0.55, 0),
      point(j + 1, 0.46, 0.05),
      point(j, 0.46, 0.05),
      yellow,
    )
    b.quad(
      point(j, 0.58, 0),
      point(j + 1, 0.58, 0),
      point(j + 1, 0.55, 0.01),
      point(j, 0.55, 0.01),
      '#fffed6',
    )
  }
  const a: Point = [-0.26, -0.07, 0.08],
    d: Point = [0.26, 0.07, 0.08]
  b.tri(a, [0.14, 0.41, 0.08], [0.06, -0.07, 0.08], 'white')
  b.tri(d, [-0.14, -0.41, 0.08], [-0.06, 0.07, 0.08], 'white')
  return b.mesh()
}

export function dispose(root: T.Object3D) {
  root.traverse((mesh) => {
    if (mesh instanceof T.Mesh || mesh instanceof T.Points) {
      if (mesh instanceof T.InstancedMesh) mesh.dispose()
      mesh.geometry.dispose()
      mesh.material.dispose()
    }
  })
}

export class Trail {
  root = new T.Group()
  chunks = new Map<number, T.Group>()
  tokens = Array.from({ length: 20 }, () => token())
  constructor() {
    this.root.add(...this.tokens)
  }
  update(run: Run) {
    const from = Math.floor((run.s - 12) / 60) * 60
    for (const [s, chunk] of this.chunks)
      if (s < from || s > from + 240) {
        this.root.remove(chunk)
        dispose(chunk)
        this.chunks.delete(s)
      }
    for (let s = from; s <= from + 240; s += 60) {
      if (this.chunks.has(s)) continue
      const chunk = stretch(run, s)
      this.chunks.set(s, chunk)
      this.root.add(chunk)
    }
    let j = 0
    for (let i = run.next; i < run.markers.length; i++) {
      const m = run.markers[i]
      if (m.s > run.s + 172 || j >= this.tokens.length) break
      if (m.kind !== 'bolt') continue
      const mesh = this.tokens[j++]
      mesh.visible = true
      mesh.position.set(m.x, 1 + 0.15 * Math.sin(run.time * 4 + i), -m.s)
      mesh.rotation.set(0, Math.sin(run.time * 4 + i) * 0.58, 0.13)
    }
    for (; j < this.tokens.length; j++) this.tokens[j].visible = false
  }
}
