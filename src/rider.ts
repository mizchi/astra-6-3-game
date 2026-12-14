import * as T from 'three'
import { Batch, type Point } from './landscape.ts'
import { clamp, type Run } from './game.ts'

const navy = '#101d3d',
  black = '#071126',
  blue = '#263663',
  orange = '#ff4b05',
  sun = '#ff8110',
  red = '#be2709',
  cyan = '#04bff8'
type Rig = T.Object3D
function group(parent: Rig, x = 0, y = 0, z = 0) {
  const g = new T.Group()
  g.position.set(x, y, z)
  parent.add(g)
  return g
}
function part(parent: Rig, geo: T.BufferGeometry, c: string, x = 0, y = 0, z = 0) {
  const mesh = new T.Mesh(
    geo,
    new T.MeshPhongMaterial({ color: c, flatShading: true, shininess: 9, specular: 0x090909 }),
  )
  parent.add(mesh)
  mesh.position.set(x, y, z)
  return mesh
}
function box(parent: Rig, c: string, x: number, y: number, z: number, w: number, h: number, d: number) {
  return part(parent, new T.BoxGeometry(w, h, d), c, x, y, z)
}
function oval(parent: Rig, c: string, x: number, y: number, z: number, w: number, h: number, d: number) {
  const o = part(parent, new T.SphereGeometry(1, 14, 10), c, x, y, z)
  o.scale.set(w, h, d)
  return o
}
function fabric(parent: Rig, c: string, rings: [number, number][], depth = 1) {
  const m = part(
    parent,
    new T.LatheGeometry(
      rings.map(([y, r]) => new T.Vector2(r, y)),
      12,
    ),
    c,
  )
  m.scale.z = depth
  return m
}
function between(g: Rig, a: T.Vector3, b: T.Vector3) {
  g.position.copy(a)
  const delta = b.clone().sub(a)
  g.scale.y = delta.length()
  g.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), delta.normalize())
}

function snowboard(parent: Rig) {
  const b = new Batch()
  const edge = (u: number, t: number, h = 0): Point => {
    const f = clamp((Math.abs(u) - 0.68) / 0.36)
    const w = 0.182 + u * u * 0.052 - 0.155 * f ** 6
    return [u, 0.055 + f * f * 0.14 + h, w * t]
  }
  for (let i = -26; i < 26; i++) {
    const u = i * 0.04,
      v = u + 0.04
    const paint = Math.abs(i) > 21 ? orange : i % 5 === 0 ? blue : navy
    b.quad(edge(u, -1), edge(u, 1), edge(v, 1), edge(v, -1), paint)
    b.quad(
      edge(u, -1, -0.044),
      edge(u, 1, -0.044),
      edge(v, 1, -0.044),
      edge(v, -1, -0.044),
      Math.abs(i) % 10 < 3 ? 'white' : navy,
    )
    for (const d of [-1, 1]) {
      b.quad(edge(u, d), edge(v, d), edge(v, d, -0.044), edge(u, d, -0.044), orange)
      b.quad(
        edge(u, d, 0.003),
        edge(v, d, 0.003),
        edge(v, d * 0.91, 0.003),
        edge(u, d * 0.91, 0.003),
        'white',
      )
    }
  }
  for (const dir of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const u = dir * (0.57 + i * 0.087)
      b.quad(
        edge(u, -0.9, 0.009),
        edge(u + 0.04, -0.9, 0.01),
        edge(u + dir * 0.08, 0.9, 0.009),
        edge(u + dir * 0.08 - 0.04, 0.9, 0.009),
        i === 0 ? orange : 'white',
      )
    }
  }
  parent.add(b.mesh(false))
}

function leg(parent: Rig, side: number) {
  const foot = group(parent, 0.37 * side, 0.073, 0)
  foot.rotation.y = -side * 0.27
  box(foot, black, 0, 0.06, -0.024, 0.22, 0.12, 0.345)
  box(foot, blue, 0, 0.12, -0.024, 0.214, 0.105, 0.31)
  box(foot, navy, 0, 0.165, 0.07, 0.225, 0.22, 0.16)
  box(foot, orange, 0, 0.123, 0.067, 0.23, 0.042, 0.176)
  box(foot, '#e8f4ff', 0, 0.22, 0.15, 0.115, 0.036, 0.015)
  const shin = group(parent),
    thigh = group(parent)
  fabric(shin, navy, [
    [0, 0.084],
    [0.07, 0.153],
    [0.19, 0.138],
    [0.32, 0.155],
    [0.73, 0.133],
    [0.95, 0.15],
    [1.13, 0.085],
  ])
  fabric(shin, blue, [
    [0.17, 0.14],
    [0.235, 0.15],
    [0.3, 0.145],
  ])
  fabric(thigh, navy, [
    [-0.17, 0.065],
    [-0.05, 0.147],
    [0.32, 0.157],
    [0.44, 0.15],
    [0.68, 0.185],
    [1, 0.163],
    [1.14, 0.079],
  ])
  box(thigh, blue, side * 0.151, 0.58, 0, 0.05, 0.4, 0.24)
  box(thigh, black, side * 0.167, 0.72, 0, 0.055, 0.07, 0.255)
  const ankle = new T.Vector3(side * 0.37, 0.22, 0.031)
  return (y: number, turn: number, tuck: number) => {
    const knee = new T.Vector3(
      side * (0.43 + tuck * 0.05) - turn * 0.095,
      0.51 - tuck * 0.04,
      -0.202 - tuck * 0.08,
    )
    const hip = new T.Vector3(side * 0.145 - turn * 0.06, y, 0.058 + tuck * 0.08)
    between(shin, ankle, knee)
    between(thigh, knee, hip)
  }
}

function arm(parent: Rig, side: number) {
  const sleeve = group(parent),
    forearm = group(parent),
    glove = group(parent)
  fabric(sleeve, orange, [
    [-0.26, 0.01],
    [-0.18, 0.09],
    [0, 0.143],
    [0.41, 0.135],
    [0.72, 0.145],
    [0.87, 0.129],
    [1.1, 0.105],
  ])
  fabric(sleeve, sun, [
    [0.41, 0.136],
    [0.5, 0.148],
    [0.61, 0.141],
  ])
  fabric(forearm, orange, [
    [-0.2, 0.06],
    [0, 0.124],
    [0.3, 0.136],
    [0.62, 0.109],
    [0.72, 0.12],
    [0.9, 0.094],
  ])
  fabric(forearm, black, [
    [0.84, 0.098],
    [1, 0.088],
    [1, 0.04],
  ])
  oval(glove, black, 0, 0.07, 0, 0.077, 0.127, 0.095)
  oval(glove, navy, 0, 0.028, -0.074, 0.056, 0.072, 0.059)
  box(glove, blue, 0.047 * side, 0.06, 0.04, 0.061, 0.107, 0.102)
  box(sleeve, navy, 0.036 * side, 0.35, 0.119, 0.103, 0.19, 0.034)
  return (turn: number, air: number, t: number, grab: number) => {
    const shoulder = new T.Vector3(side * 0.235, 0.48, 0)
    const elbow = new T.Vector3(
      side * (0.51 + 0.07 * air),
      0.246 + 0.07 * air - side * turn * 0.16,
      0.012 + 0.105 * side,
    )
    const hand = new T.Vector3(
      side * (0.777 + 0.09 * air),
      0.19 + 0.16 * air - side * turn * 0.28 + 0.032 * Math.sin(t * 5 + side),
      -0.1 + side * 0.17,
    )
    if (side === -1) {
      hand.lerp(new T.Vector3(-0.54, -0.45, -0.22), grab)
      elbow.lerp(new T.Vector3(-0.53, 0.02, -0.06), grab)
    }
    between(sleeve, shoulder, elbow)
    between(forearm, elbow, hand)
    glove.position.copy(hand)
    glove.quaternion.copy(forearm.quaternion)
  }
}

export function makeRider() {
  const root = new T.Group(),
    pivot = group(root, 0, 0.87, 0),
    stance = group(pivot, 0, -0.87, 0)
  snowboard(stance)
  const legs = [leg(stance, 1), leg(stance, -1)]
  const body = group(stance)
  const arms = [arm(body, 1), arm(body, -1)]
  oval(body, navy, 0, 0, 0, 0.299, 0.177, 0.2)
  fabric(
    body,
    orange,
    [
      [-0.074, 0.248],
      [-0.026, 0.316],
      [0.09, 0.305],
      [0.14, 0.283],
      [0.17, 0.306],
      [0.39, 0.291],
      [0.51, 0.32],
      [0.598, 0.223],
      [0.64, 0.125],
    ],
    0.79,
  )
  fabric(
    body,
    red,
    [
      [-0.06, 0.294],
      [-0.018, 0.316],
    ],
    0.79,
  )
  box(body, red, 0, 0.265, -0.226, 0.021, 0.52, 0.035)
  // Jacket badge, facing the chase camera.
  const logo = new Batch()
  for (const i of [-1, 1]) {
    const x = i * 0.047
    logo.tri(
      [x - 0.054, 0.218, 0.24],
      [x + i * 0.01, 0.218, 0.24],
      [x, 0.32 + i * 0.009, 0.24],
      '#ffefce',
    )
    logo.tri([x + 0.011, 0.27, 0.24], [x + 0.054, 0.218, 0.24], [x + 0.09, 0.218, 0.24], '#ffefce')
  }
  body.add(logo.mesh(false))
  oval(body, red, 0, 0.514, 0.15, 0.31, 0.173, 0.177)
  oval(body, orange, 0, 0.565, 0.153, 0.307, 0.143, 0.188)
  oval(body, '#981e08', 0, 0.654, 0.16, 0.222, 0.067, 0.146)
  const head = group(body, 0, 0.74, -0.037)
  oval(head, black, 0, 0.02, -0.009, 0.204, 0.224, 0.204)
  oval(head, blue, 0, 0.114, 0, 0.239, 0.207, 0.241)
  oval(head, navy, 0, 0.12, 0.016, 0.24, 0.195, 0.242)
  oval(head, black, 0, 0.072, 0.002, 0.244, 0.076, 0.256)
  oval(head, orange, 0, 0.071, 0.003, 0.246, 0.033, 0.257)
  oval(head, black, 0, 0.049, -0.165, 0.237, 0.119, 0.11)
  oval(head, '#ff9609', 0, 0.055, -0.18, 0.215, 0.097, 0.1)
  oval(head, '#ffe470', 0, 0.09, -0.2, 0.182, 0.043, 0.077)
  for (const dir of [-1, 1]) {
    oval(head, black, 0.198 * dir, -0.012, 0, 0.043, 0.093, 0.089)
    box(head, black, dir * 0.107, 0.293, 0.045, 0.042, 0.025, 0.125).rotation.z = -dir * 0.46
  }
  oval(head, cyan, 0, -0.115, 0, 0.221, 0.092, 0.216)
  const scarf = Array.from({ length: 12 }, (_, i) =>
    box(head, i === 9 ? '#f1faff' : i === 10 ? blue : cyan, 0, 0, 0, 0.102, 0.026, 0.083),
  )
  function pose(r: Run) {
    const t = r.time,
      turn = clamp(r.vx / 13, -1, 1)
    const air = clamp(r.height * 0.94)
    const trick = r.trick
    const phase = trick ? clamp(trick.time / trick.duration) : 0
    const spin = phase * Math.PI * 2
    const grab = trick ? Math.sin(Math.PI * phase) : 0
    const fall = r.crash / 0.52
    const bounce = (0.5 + 0.5 * Math.sin(t * 9)) * 0.055
    const tuck =
      0.14 + air * 0.32 + grab * 0.42 + r.compression * 0.55 + (r.boosting ? 0.26 : 0) + bounce
    const y = 0.88 - tuck * 0.235
    root.position.set(r.x, r.height + 0.02, -r.s)
    pivot.rotation.order = 'YXZ'
    pivot.rotation.y = 1.1 - turn * 0.54 + (trick?.kind === 'spin' ? -trick.dir * spin : 0)
    pivot.rotation.z =
      air * 0.23 + Math.sin(t * 19) * 0.01 + (trick?.kind === 'flip' ? spin : 0) + fall * 4.3
    pivot.rotation.x = -turn * 0.104 + grab * 0.21 + fall * 0.85
    body.position.set(-turn * 0.06, y, 0.058 + tuck * 0.08)
    body.rotation.set(-0.26 - tuck * 0.25, -0.58 + turn * 0.26, turn * 0.36 - 0.06, 'YXZ')
    head.rotation.set(0.22 + tuck * 0.22, -0.78 - turn * 0.16, -turn * 0.18)
    for (const fn of legs) fn(y, turn, tuck)
    for (const fn of arms) fn(turn, air, t, grab)
    scarf.forEach((piece, i) => {
      const u = i / 12
      piece.position.set(
        -0.1 - u * (0.32 + turn * 0.25),
        -0.104 + u * 0.105 + 0.084 * u * Math.sin(t * 13 - i * 0.76),
        0.19 + i * 0.061,
      )
      piece.rotation.set(
        0.72 * u * Math.cos(t * 13 - i * 0.76),
        -0.41 - turn * 0.26,
        0.5 * Math.sin(i * 0.5 + t * 11),
      )
    })
  }
  return { root, pose }
}
