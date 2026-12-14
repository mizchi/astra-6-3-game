import * as T from 'three'
import { random } from '../game.ts'
import { Forge, solid, tau, iron, black, brass, glow, type V } from './forge.ts'
import { hall, radius, gate, aisle } from './dungeon.ts'

export const flames = ['#ff691e', '#51caff', '#ff3922']
export const skies = ['#94acd8', '#92ceff', '#df8b7b']
// Build a weathered floor with broken flagstones, gilt inlays and pools of torchlight.
function mosaic(seed: number, act: number) {
  const rand = random(seed)
  const canvas = document.createElement('canvas')
  const size = 1280
  canvas.width = canvas.height = size
  const c = canvas.getContext('2d')!
  const line = (p: number[][], color: string, w: number, fill = false) => {
    c.beginPath()
    for (const [x, z] of p) c.lineTo(x, z)
    if (fill) {
      c.closePath()
      c.fillStyle = color
      c.fill()
    }
    c.lineWidth = w
    c.strokeStyle = color
    c.stroke()
  }
  c.translate(size / 2, size / 2)
  const u = size / 2
  const corners = []
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) * tau) / 8
    const x = Math.cos(a),
      y = Math.sin(a)
    corners.push([
      Math.sign(x) * (Math.abs(x) > 0.5 ? u : u - 200),
      Math.sign(y) * (Math.abs(y) > 0.5 ? u : u - 200),
    ])
  }
  line(corners, '#17161c', 1, true)
  c.clip()
  const tile = 80
  for (let j = -8; j < 8; j++)
    for (let i = -9; i < 9; i++) {
      const x = i * tile + (j % 2) * 40 + 2,
        y = j * tile + 2,
        w = tile - 4
      const stone = [
        [x + 4, y],
        [x + w - 5, y],
        [x + w, y + rand() * 11],
        [x + w, y + w - 6],
        [x + w - rand() * 12, y + w],
        [x + 6, y + w],
        [x, y + w - rand() * 9],
        [x, y + 4],
      ]
      line(stone, ['#464343', '#3d4550', '#493939'][act], 1, true)
      line(stone.slice(0, 2), '#d4c9ae53', 2)
      line(stone.slice(2, 4), '#09090f9b', 3)
      line(stone.slice(4, 6), '#141317b0', 3)
      line(stone.slice(6), '#ede1cb41', 2)
      const t = rand() * 0.3
      c.fillStyle = 'rgba(4,4,12,' + t + ')'
      c.fillRect(x, y, w, w)
      if (rand() < 0.34) {
        let a = x + rand() * w,
          b = y
        for (let n = 0; n < 4; n++) {
          const X = a + (rand() - 0.5) * 33,
            Y = b + rand() * 21
          line(
            [
              [a, b],
              [X, Y],
            ],
            '#191720ac',
            rand() * 3 + 0.5,
          )
          a = X
          b = Y
        }
      }
    }
  // Radial script cut into the paving.
  const ring = (r: number, col: string, w: number) => {
    c.beginPath()
    c.arc(0, 0, r, 0, tau)
    c.lineWidth = w
    c.strokeStyle = col
    c.stroke()
  }
  const ink = ['#a28b62', '#94a9ba', '#b08053'][act]
  for (const r of [64, 78, 203, 228, 235, 343, 350, 396, 407, 538, 550]) {
    ring(r, '#16141b', 8)
    ring(r, ink + 'af', 3)
  }
  for (let i = 0; i < 96; i++) {
    c.rotate(tau / 96)
    if (i % 8 === 0) {
      line(
        [
          [0, 349],
          [43, 225],
          [0, 94],
          [-43, 225],
          [0, 349],
        ],
        ink + '94',
        3,
      )
      line(
        [
          [-13, 212],
          [0, 170],
          [13, 212],
          [0, 270],
          [-13, 212],
        ],
        ink + 'aa',
        2,
      )
      line(
        [
          [0, 409],
          [18, 445],
          [0, 528],
          [-18, 445],
          [0, 409],
        ],
        ink + '7c',
        4,
      )
    }
    line(
      [
        [0, 360],
        [0, 386],
        [-7, 378],
      ],
      ink + 'cd',
      2.7,
    )
    line(
      [
        [rand() * 10, 366],
        [-8, 375],
        [7, 380],
      ],
      ink + 'ad',
      2.1,
    )
  }
  for (let i = 0; i < 8; i++) {
    c.rotate(tau / 8)
    line(
      [
        [-20, 0],
        [0, 72],
        [20, 0],
      ],
      ink + 'a6',
      3,
    )
  }
  line([...corners, corners[0]], '#0a090dc0', 36)
  for (const p of [0.94, 0.96, 0.976])
    line(
      [...corners, corners[0]].map(([x, y]) => [x * p, y * p]),
      ink,
      2,
    )
  const fog = (x: number, z: number, r: number, tint: string) => {
    const g = c.createRadialGradient(x, z, 0, x, z, r)
    g.addColorStop(0, tint)
    g.addColorStop(1, tint.slice(0, 7) + '00')
    c.fillStyle = g
    c.fillRect(x - r, z - r, 2 * r, 2 * r)
  }
  for (let i = 0; i < 570; i++)
    fog(
      (rand() - 0.5) * size,
      (rand() - 0.5) * size,
      rand() * 133 + 5,
      rand() < 0.6 ? '#120e1197' : '#bda89431',
    )
  for (let i = 0; i < 13500; i++) {
    c.fillStyle = i % 3 ? '#08060852' : '#c6bcb233'
    c.fillRect(rand() * size - u, rand() * size - u, rand() * 3, rand() * 4)
  }
  for (let i = 0; i < 9; i++) {
    const x = rand() * size - u,
      z = rand() * size - u
    for (let k = 0; k < 130; k++) {
      const a = rand() * tau,
        r = rand() ** 2 * 98
      c.fillStyle = '#30060b85'
      c.beginPath()
      c.ellipse(x + r * Math.cos(a), z + r * Math.sin(a), rand() * 7, rand() * 5, a, 0, tau)
      c.fill()
    }
  }
  if (act > 0) {
    const tone = act === 1 ? '#65ccff' : '#ff4a0b'
    c.shadowBlur = 16
    c.shadowColor = tone
    for (let i = 0; i < 19; i++) {
      let x = rand() * 940 - 470,
        z = rand() * 950 - 475
      const a = rand() * tau
      for (let j = 0; j < 11; j++) {
        const u = x + Math.sin(a) * 21 + rand() * 31 - 15,
          v = z + Math.cos(a) * 21 + rand() * 31 - 15
        line(
          [
            [x, z],
            [u, v],
          ],
          tone + 'b8',
          rand() * 2,
        )
        x = u
        z = v
      }
    }
    c.shadowBlur = 0
  }
  const shade = c.createRadialGradient(0, 0, 90, 0, 0, 783)
  shade.addColorStop(0, '#04020211')
  shade.addColorStop(0.68, '#09071031')
  shade.addColorStop(1, '#040210e9')
  c.fillStyle = shade
  c.fillRect(-u, -u, size, size)
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      fog(502 * x, 377 * z, 243, flames[act] + '8a')
      fog(502 * x, 377 * z, 97, '#000000fb')
      fog(x * 198, z * 576, 190, flames[act] + '4a')
    }
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}
function column(b: Forge, x: number, z: number, h: number, r: number) {
  b.band(x, -3, z, r * 1.34, r * 1.34, 3.31, black, 8)
  for (const [y, w, size] of [
    [0.3, 1.5, 0.21],
    [0.51, 1.34, 0.18],
    [0.69, 1.07, 0.21],
    [h - 0.32, 1.23, 0.25],
    [h - 0.1, 1.5, 0.28],
  ]) {
    b.band(x, y, z, r * w, r * w, size, iron, 8)
    b.band(x, y + 0.025, z, r * (w + 0.017), r * (w + 0.017), 0.045, brass, 8)
  }
  b.band(x, 0.72, z, r, r * 0.91, h - 0.74, '#373441', 12)
  for (let i = 0; i < 8; i++)
    b.band(
      x + r * Math.sin((i * tau) / 8),
      0.72,
      z + r * Math.cos((i * tau) / 8),
      r * 0.17,
      r * 0.17,
      h - 0.9,
      '#5c524e',
      7,
    )
  b.band(x, h + 0.19, z, r * 1.24, 0.14, r * 1.4, '#312e34', 8)
  b.band(x, h + 0.37, z, r * 0.37, 0, r * 3.8, brass, 6)
}
function arch(b: Forge, x: number, z: number, width: number, y: number) {
  for (let i = 0; i < 22; i++) {
    const point = (i: number, edge: number, side: number): V => {
      const a = (i * Math.PI) / 22
      return [x + (width + edge) * Math.cos(a), y + (width + edge) * Math.sin(a) * 1.38, z + side]
    }
    b.quad(
      point(i, 0, 0.26),
      point(i + 0.965, 0, 0.26),
      point(i + 0.965, 0.52, 0.26),
      point(i, 0.52, 0.26),
      i % 2 ? '#594d45' : '#443b38',
    )
    b.quad(
      point(i, 0, -0.26),
      point(i + 0.965, 0, -0.26),
      point(i + 0.965, 0, 0.26),
      point(i, 0, 0.26),
      black,
    )
    b.quad(
      point(i, 0.52, -0.26),
      point(i + 0.965, 0.52, -0.26),
      point(i + 0.965, 0.52, 0.26),
      point(i, 0.52, 0.26),
      iron,
    )
    b.rod(point(i, 0.1, 0.29), point(i + 1, 0.1, 0.29), 0.043, brass)
  }
}
export function chapel(seed: number, index: number, narrow: boolean) {
  const act = Math.floor(index / 3),
    rand = random(seed + 113 * index)
  const c = hall(seed, index),
    r = radius
  const root = new T.Group(),
    b = new Forge()
  root.position.set(c.x, 0, c.z)
  const floor = new T.Mesh(
    new T.PlaneGeometry(r * 2, r * 2),
    new T.MeshBasicMaterial({ map: mosaic(seed + index, act), alphaTest: 0.35 }),
  )
  floor.rotation.x = -Math.PI / 2
  root.add(floor)
  const fires: T.Sprite[] = []
  function fire(x: number, z: number, k: number) {
    b.band(x, -0.14, z, 0.58 * k, 0.42 * k, 0.36 * k, iron, 8)
    b.band(x, 0.21 * k, z, 0.34 * k, 0.21 * k, 1.12 * k, black, 8)
    b.band(x, 1.08 * k, z, 0.24 * k, 0.57 * k, 0.37 * k, brass, 9)
    b.band(x, 1.37 * k, z, 0.6 * k, 0.6 * k, 0.11 * k, iron, 9)
    for (let j = 0; j < 8; j++) {
      const a = (j * tau) / 8
      b.band(
        x + 0.49 * k * Math.cos(a),
        1.46 * k,
        z + 0.49 * k * Math.sin(a),
        0.07 * k,
        0,
        0.45 * k,
        iron,
        5,
      )
    }
    for (let j = 0; j < 5; j++) {
      const sprite = glow(
        root,
        x + (rand() - 0.5) * 0.51 * k,
        (1.64 + rand() * 0.25) * k,
        z + (rand() - 0.5) * 0.41 * k,
        j === 0 ? '#fff1a6' : flames[act],
        k,
        1,
      )
      fires.push(sprite)
    }
    glow(root, x, 1.84 * k, z, flames[act], 6 * k, 0.76)
  }
  for (const d of [-1, 1]) {
    if (narrow) {
      const x = d * (aisle + 0.96)
      for (let i = -3; i <= 3; i++) {
        const z = i * 2.63
        b.box(x, 0, z, 1.9, 0.38, 2.6, black)
        b.box(x, 0.38, z, 1.65, 0.65, 2.37, iron)
        b.box(x, 1.03, z, 1.85, 0.12, 2.54, '#786454')
        b.box(x, 1.15, z, 1.59, 0.13, 2.22, '#443e40')
        b.box(x, 1.28, z, 0.1, 0.04, 1.7, brass)
        b.box(x, 1.28, z - 0.33, 0.89, 0.04, 0.1, brass)
        if (i % 2 === 0) fire(x + 0.45 * d, z, 1.04)
      }
    }
    for (const v of [-1, 1]) {
      fire(7.55 * d, 5.65 * v, 1)
      fire(d * 2.92 - c.x, v * 8.26, 0.66)
      column(b, d * 7.95, v * 8.28, v < 0 ? 6 : 1.35, 0.8)
      column(b, d * 2.99 - c.x, v * 9.74, v < 0 ? 5.2 : 1.55, 0.63)
      for (let j = 0; j < 18; j++) {
        const x = d * (7.08 + rand() * 1.61),
          z = v * (0.41 + rand() * 4.3),
          h = rand() * 0.54 + 0.13
        b.band(x, 0, z, 0.052, 0.045, h, '#c09c79', 5)
        b.band(x, h, z, 0.06, 0, 0.17, '#ffbb54', 5)
        if (j % 4 === 0) glow(root, x, h, z, flames[act], 1.24, 0.68)
      }
    }
    for (let i = -2; i <= 2; i++) {
      const z = i * 4.5
      column(b, 10.27 * d, z, 3.1 + rand() * 3.5, 0.67)
      if (i === 2) continue
      b.box(d * 10.39, -5, z + 2.25, 0.8, 6.19, 4.36, '#3b3843')
      for (let j = 0; j < 8; j++) {
        b.band(d * 10.33, 1.12, z + 0.53 * j, 0.125, 0.035, 1.34, iron, 5)
        b.band(d * 10.33, 2.35, z + 0.53 * j, 0.132, 0, 0.64, brass, 5)
      }
    }
    const px = 2.99 * d - c.x
    for (let j = 0; j < 7; j++) {
      const x = px + (j - 3) * 0.146
      b.quad(
        [x, 4.7, -9.04],
        [x + 0.15, 4.7, -9.04],
        [x + 0.15, 1.6 + rand(), -9.05],
        [x, 1.84 + rand() * 0.6, -9.05],
        j === 3 ? '#bb8d4e' : '#6c1727',
      )
    }
    for (let k = 0; k < 11; k++) {
      const x = d * (6 + rand() * 13),
        z = -17 + rand() * 27
      if (Math.abs(x) > 11.4) column(b, x, z, rand() * 8 + 1.5, rand() * 0.75 + 0.43)
    }
  }
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 29; i++) {
      const x = (i - 14) * 0.65
      if (Math.abs(x + c.x) < 2.52) continue
      const z = sign * (r - 0.08 - Math.max(0, Math.abs(x) - (r - 3)))
      b.box(x, -3, z, 0.636, 3.22 + rand() * 0.17, 0.44, '#423940')
    }
  }
  if (act === 1) {
    for (const d of [-1, 1])
      for (let j = 0; j < 24; j++) {
        const x = d * (8.76 + rand() * 0.74),
          z = 12 * (rand() - 0.5),
          h = 0.52 + rand() * 2.95
        b.band(x, 0, z, 0.46, 0, h, '#6296b7', 5, 1, -d * 0.38, 0.31)
        if (j % 5 === 0) glow(root, x - d * 0.3, h * 0.62, z, '#59c6ff', 2.6, 0.57)
      }
  } else if (act === 2) {
    for (const d of [-1, 1])
      for (let j = 0; j < 12; j++) {
        const z = 13 * (rand() - 0.5),
          x = d * (8.54 + rand() * 0.85)
        b.band(x, -0.11, z, 0.37, 0, rand() * 2.83 + 0.93, '#432b30', 5, 1, d * 0.45, 0.13)
        glow(root, x - d * 0.46, 0.32, z, '#ee3405', 3, 0.62)
      }
  }
  for (let j = 0; j < 260; j++) {
    const a = rand() * tau,
      d = 6.8 + rand() * 3.64
    const x = Math.cos(a) * d,
      z = Math.sin(a) * d
    if (Math.abs(x) > 9.51 || Math.abs(z) > 9.51 || Math.abs(x + c.x) < 2.5) continue
    const k = 0.036 + rand() ** 3 * 0.28
    b.band(x, 0, z, k, k * 0.74, k * 0.87, j % 2 ? '#514846' : '#373740', 5, 0.78)
  }
  for (let i = 0; i < 12; i++) {
    b.box(-c.x, -1.63, -r - 0.245 - i * 0.49, 4.8, 1.62, 0.475, i % 2 ? '#46404a' : '#39363f')
    for (const d of [-1, 1]) b.box(-c.x + d * 2.4, -2, -r - 0.245 - i * 0.49, 0.34, 2.18, 0.47, brass)
  }
  // A pointed arcade rises above the exit. Its bars sink when the fight ends.
  arch(b, -c.x, -9.84, 2.76, 4.29)
  for (let j = -3; j <= 3; j++) {
    const x = j * 3.7 - c.x
    column(b, x, -18, 8.5, 0.77)
    if (j < 3) arch(b, x + 1.85, -18, 1.67, 5)
  }
  const grill = new Forge()
  for (let i = -6; i <= 6; i++) grill.band(i * 0.389, -0.3, 0, 0.058, 0.058, 4.76, iron, 5)
  for (let i = 0; i < 3; i++) grill.box(0, 0.32 + i * 1.8, 0, 4.92, 0.14, 0.19, brass)
  const bars = solid(grill)
  bars.position.set(-c.x, 0, gate(index).z - c.z)
  root.add(solid(b), bars)
  const light = glow(root, -c.x, 1.12, -9.69, '#ffe0a1', 4, 1)
  return {
    root,
    update(t: number, open: boolean) {
      bars.position.y = open ? Math.max(-5, bars.position.y - 0.22) : 0
      light.visible = open
      for (const [i, f] of fires.entries()) {
        const k = i % 5 === 0 ? 1.19 : 0.78
        f.scale.set(k, k * (1.7 + 0.62 * Math.sin(t * 12 + i * 12.7)), 1)
      }
    },
  }
}
