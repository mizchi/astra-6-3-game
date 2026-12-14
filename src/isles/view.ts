import * as T from 'three'
import { Batch } from '../landscape.ts'
import { clamp, lerp } from '../game.ts'
import {
  chunk,
  length,
  reefs,
  regionAt,
  seedsNear,
  themes,
  type Island,
  type Point,
  type Sea,
  type Seed,
} from './world.ts'
import { garden, orb, reef } from './scenery.ts'
import { glider, ocean, whale } from './ocean.ts'
import type { Flight } from './flight.ts'

function remove(g: T.Object3D) {
  g.removeFromParent()
  g.traverse((o) => {
    if (o instanceof T.Mesh || o instanceof T.Line) {
      o.geometry.dispose()
      o.material.dispose()
    }
  })
}
function ring(r: number, w: number, color: string) {
  const m = new T.Mesh(
    new T.RingGeometry(r - w, r, 56),
    new T.MeshBasicMaterial({
      color,
      side: T.DoubleSide,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    }),
  )
  m.rotation.x = -Math.PI / 2
  return m
}
function blossom(bit: number) {
  const base = new T.Group(),
    symbol = new T.Group(),
    b = new Batch()
  const tone = themes[bit].accent
  const disc = ring(1.72, 0.12, 'white'),
    rim = ring(1.4, 0.08, tone)
  disc.position.y = rim.position.y = 0.12
  const halo = ring(1.47, 0.04, '#ffffe1')
  halo.rotation.x = 0
  halo.position.z = -0.13
  if (bit === 1) {
    orb(b, 0, 0, 0, 0.89, '#ff9b12', 0.59)
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5
      b.tri(
        [Math.cos(a - 0.17) * 0.87, Math.sin(a - 0.17) * 0.87, 0],
        [Math.cos(a + 0.17) * 0.87, Math.sin(a + 0.17) * 0.87, 0],
        [Math.cos(a) * 1.36, Math.sin(a) * 1.36, 0],
        '#ffdd40',
      )
    }
    orb(b, 0, 0, 0.21, 0.67, '#ffdd2d', 0.65)
    orb(b, -0.2, 0.21, 0.61, 0.15, '#fffec5')
  } else if (bit === 2) {
    for (const d of [-1, 1]) {
      b.tri([0, -1, 0], [d * 0.78, 0.14, 0], [d * 1.14, 1.07, 0], d === 1 ? '#8eff67' : '#0d965a')
      b.tri([0, -1, 0], [d * 1.14, 1.07, 0], [d * 1.19, -0.2, 0], d === 1 ? '#12c663' : '#75ea5e')
      b.tri([0, -1, 0.05], [d * 0.22, -0.39, 0.05], [d * 0.98, 0.86, 0.05], '#ffffbf')
    }
  } else {
    for (let j = 0; j < 5; j++) {
      const a = j * Math.PI * 0.4
      orb(b, 0.68 * Math.sin(a), 0.68 * Math.cos(a), 0, 0.564, '#ff5286', 0.67)
    }
    orb(b, 0, 0, 0.22, 0.49, '#ffdf63')
  }
  const glints = new Batch()
  for (let i = 0; i < 13; i++) {
    const a = i * 2.4,
      r = 1.1 + 0.98 * Math.sin(i * 23),
      x = Math.sin(a) * r,
      y = Math.cos(a) * r
    glints.tri([x - 0.055, y, 0.3], [x, y + 0.17, 0.3], [x + 0.055, y, 0.3], '#ffffdc')
    glints.tri([x - 0.055, y, 0.3], [x, y - 0.17, 0.3], [x + 0.055, y, 0.3], '#ffffdc')
  }
  symbol.add(b.mesh(), halo, glints.mesh())
  base.add(disc, rim, symbol)
  return { base, disc, symbol }
}

function stroke(points: Point[], h: number, tone: string, width: number) {
  const b = new Batch()
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1],
      p = points[i]
    const d = length(a, p) || 1,
      dx = ((a.z - p.z) / d) * width,
      dz = ((p.x - a.x) / d) * width
    b.quad(
      [a.x + dx, h, a.z + dz],
      [a.x - dx, h, a.z - dz],
      [p.x - dx, h, p.z - dz],
      [p.x + dx, h, p.z + dz],
      tone,
    )
  }
  return b.mesh(false)
}

const altitude = 3.15
export function view(canvas: HTMLCanvasElement, s: Sea) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(54, 1, 0.18, 640)
  scene.fog = new T.FogExp2('#b6e7ed', 0.0094)
  const sea = ocean(),
    plane = glider(),
    shadow = new T.Mesh(
      new T.CircleGeometry(1.21, 5),
      new T.MeshBasicMaterial({ color: '#0b506d', transparent: true, opacity: 0.36 }),
    )
  shadow.rotation.x = -Math.PI / 2
  // Keep the folded wing readable as the player passes behind a tree or a sail.
  plane.material.depthTest = false
  plane.material.transparent = true
  plane.material.depthWrite = false
  plane.renderOrder = 5
  scene.add(...sea.objects, plane, shadow)
  const ray = new T.Raycaster(),
    surface = new T.Plane(new T.Vector3(0, 1, 0), -altitude)
  function at(x: number, y: number): Point | null {
    ray.setFromCamera(new T.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), camera)
    const q = ray.ray.intersectPlane(surface, new T.Vector3())
    return q && q.distanceTo(camera.position) < 125 ? { x: q.x, z: q.z } : null
  }
  function resize() {
    camera.aspect = innerWidth / innerHeight
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(
      Math.min(devicePixelRatio, 1.75, Math.sqrt(3200000 / innerWidth / innerHeight)),
    )
    renderer.setSize(innerWidth, innerHeight, false)
  }
  resize()
  window.addEventListener('resize', resize)
  const chunks = new Map<string, T.Group>()
  const seeds = new Map<string, ReturnType<typeof blossom> & { seed: Seed }>()
  const lands = new Map<Island, { root: T.Group; mask: number; born: number; whale?: T.Mesh }>()
  const fans = new Set<T.Object3D>()
  const list = (object: T.Object3D, add: boolean) =>
    object.traverse((o) => {
      if (o.name === 'rotor') {
        if (add) fans.add(o)
        else fans.delete(o)
      }
    })
  let last = { x: Infinity, z: Infinity }
  let dirty = true,
    zoom = 0,
    angle = 0,
    viewHeight = 0,
    wind = 0
  let prevPos: Point = { x: 0, z: 0 }
  let outline = new T.Group()
  let drawn: Point[] | undefined
  scene.add(outline)
  function refresh(p: Point, t: number) {
    const i = Math.round(p.x / chunk),
      j = Math.round(p.z / chunk)
    const visible = new Set<string>()
    for (let u = i - 2; u <= i + 2; u++)
      for (let v = j - 3; v <= j + 1; v++) {
        const id = u + ',' + v
        visible.add(id)
        if (chunks.has(id)) continue
        const g = new T.Group()
        for (const r of reefs(s.key, u, v)) g.add(reef(r, regionAt(s.key, r).canopy))
        list(g, true)
        scene.add(g)
        chunks.set(id, g)
      }
    for (const [id, g] of chunks)
      if (!visible.has(id)) {
        list(g, false)
        remove(g)
        chunks.delete(id)
      }
    const around = seedsNear(s, p, 60)
    for (const [id, obj] of seeds)
      if (!around.some((q) => q.id === id)) {
        remove(obj.base)
        seeds.delete(id)
      }
    for (const seed of around)
      if (!seeds.has(seed.id)) {
        const obj = blossom(seed.bit)
        seeds.set(seed.id, { ...obj, seed })
        obj.base.position.set(seed.x, 0, seed.z)
        scene.add(obj.base)
      }
    for (const [island, land] of lands)
      if (
        !s.islands.includes(island) ||
        land.mask !== island.biome ||
        length(island.center, p) > 135 + island.radius
      ) {
        list(land.root, false)
        remove(land.root)
        if (land.whale) remove(land.whale)
        lands.delete(island)
      }
    for (const island of s.islands) {
      if (lands.has(island) || length(p, island.center) > 126 + island.radius) continue
      const root = garden(island)
      scene.add(root)
      list(root, true)
      const animal = island.biome === 7 && island.id === island.group ? whale() : undefined
      if (animal) scene.add(animal)
      lands.set(island, { root, mask: island.biome, born: dirty ? t : t - 1, whale: animal })
    }
    last = p
    dirty = false
  }
  function pick(x: number, y: number) {
    let near: Seed | undefined,
      d = Infinity
    for (const obj of seeds.values()) {
      const p = obj.symbol.getWorldPosition(new T.Vector3()).project(camera)
      if (p.z > 1 || p.z < 0) continue
      const delta = Math.hypot(x - ((p.x + 1) * innerWidth) / 2, y - ((1 - p.y) * innerHeight) / 2)
      if (
        delta < d &&
        delta < Math.max(24, (innerHeight * 1.65) / camera.position.distanceTo(obj.base.position))
      ) {
        near = obj.seed
        d = delta
      }
    }
    return near
  }
  function draw(
    f: Flight,
    t: number,
    dt: number,
    drawing: boolean,
    active: boolean,
    wide: boolean,
    boost: boolean,
  ) {
    const p = f.pos
    if (dirty || length(last, p) > 5) refresh(p, t)
    if (!drawing || !viewHeight) {
      const tall = clamp(1.35 - camera.aspect)
      zoom = lerp(zoom, wide ? 1.52 : active ? 1 : 0, 1 - Math.exp(-dt * 2.3))
      const tilt = 0.298 + zoom * 0.434 + tall * 0.081
      wind = lerp(wind, boost ? 1 : 0, 1 - Math.exp(-dt * 5))
      viewHeight = (14.2 + tall * 9 + zoom * (18 + tall * 11)) * (1 + wind * 0.08)
      const distance = (viewHeight - altitude) / Math.tan(tilt + 0.178 - 0.111 * zoom)
      prevPos =
        length(prevPos, p) > 44 || t < 0.1
          ? p
          : {
              x: lerp(prevPos.x, p.x, 1 - Math.exp(-dt * 5)),
              z: lerp(prevPos.z, p.z, 1 - Math.exp(-dt * 5)),
            }
      camera.position.set(prevPos.x, viewHeight, prevPos.z + distance)
      camera.rotation.x = -tilt
      camera.updateMatrixWorld()
    }
    sea.update(t, camera, regionAt(s.key, p), dt)
    const diff = Math.atan2(Math.sin(f.heading - angle), Math.cos(f.heading - angle))
    angle += diff * (1 - Math.exp(-dt * 9))
    plane.rotation.set(
      Math.sin(t * 2.4) * 0.047,
      -angle,
      clamp(-diff * 0.52, -0.64, 0.64) + 0.049 * Math.sin(t * 1.9),
      'YXZ',
    )
    plane.position.set(p.x, altitude + 0.17 * Math.sin(t * 2), p.z)
    plane.scale.setScalar(1 + zoom * 0.24)
    shadow.position.set(p.x + 0.61, 0.17, p.z + 0.54)
    shadow.rotation.z = angle
    for (const fan of fans) fan.rotation.z += dt * 0.42
    for (const { symbol, disc, seed, base } of seeds.values()) {
      symbol.position.y = 2.95 + Math.sin(t * 1.9 + seed.x) * 0.21
      symbol.quaternion.copy(camera.quaternion)
      symbol.rotateZ(0.13 * Math.sin(t * 1.4 + seed.z))
      base.scale.setScalar(clamp((55 - length(seed, p)) / 17, 0, 1))
      disc.scale.setScalar(1 + 0.13 * Math.sin(t * 2.7 + seed.x))
    }
    for (const [island, land] of lands) {
      const amount = clamp((t - land.born) * 1.35)
      land.root.scale.y = Math.max(
        0.01,
        1 - Math.pow(1 - amount, 3) + 0.1 * Math.sin(amount * Math.PI * 2),
      )
      if (land.whale) {
        const a = t * 0.47 + island.id
        const r = island.radius + 3
        land.whale.position.set(
          island.center.x + Math.cos(a) * r,
          5.1 + 0.93 * Math.sin(t * 1.7),
          island.center.z + Math.sin(a) * r,
        )
        land.whale.rotation.set(0.22 * Math.cos(t * 1.7), -a + Math.PI, 0.12, 'YXZ')
      }
    }
    if (f.moving || drawn !== f.trail || f.route.length) {
      drawn = f.trail
      remove(outline)
      outline = new T.Group()
      const path = [...f.trail, f.pos]
      if (path.length > 2) {
        outline.add(stroke(path, 2.88, '#ffab35', 0.19), stroke(path, 2.91, '#fff7c2', 0.092))
        if (f.trail.length > 4) {
          const start = ring(1, 0.14, '#fff7a2')
          start.position.set(path[0].x, 2.92, path[0].z)
          outline.add(start)
        }
      }
      if (f.route.length) outline.add(stroke([p, ...f.route], 2.83, '#d7fffb', 0.072))
      scene.add(outline)
    }
    renderer.render(scene, camera)
  }
  return {
    draw,
    at,
    pick,
    invalidate() {
      dirty = true
    },
  }
}
