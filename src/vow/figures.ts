import * as T from 'three'
import {
  Forge,
  tau,
  place,
  brass,
  gold,
  black,
  bone,
  steel,
  iron,
  shadow,
  glow,
  type V,
} from './forge.ts'
import type { Kind } from './types.ts'

function crown(b: Forge, lord: boolean) {
  for (let i = 0; i < 11; i++) {
    const a = i * 0.51 - 2.55,
      x = Math.sin(a) * 0.243,
      z = -Math.cos(a) * 0.232
    const h = i === 5 ? 0.43 : i % 2 ? 0.32 : 0.19
    b.band(x, 0.79, z, 0.065, 0, h * (lord ? 1.5 : 1), i % 2 ? brass : gold, 5, 1, x * 0.29, z * 0.28)
  }
  b.band(0, 0.77, 0, 0.265, 0.27, 0.058, brass, 12)
}
function antler(b: Forge, d: number, c: string) {
  let start: V = [d * 0.16, 0.72, 0.06]
  for (const [x, y, z, r] of [
    [0.37, 0.86, 0.07, 0.105],
    [0.58, 1.05, 0.11, 0.066],
    [0.6, 1.38, 0.02, 0.034],
    [0.74, 1.58, -0.04, 0],
  ]) {
    const end: V = [x * d, y, z]
    b.rod(start, end, r + 0.04, c, r)
    if (r > 0) b.rod(end, [d * (x + 0.25), y + 0.23, z - 0.04], r * 0.66, c, 0)
    start = end
  }
}
export function figure(kind: Kind | 'knight', act: number, elite = false) {
  const hero = kind === 'knight',
    lord = kind === 'lord',
    mage = kind === 'seer',
    bare = kind === 'hollow'
  const coat = hero
    ? '#951522'
    : lord
      ? ['#6d1924', '#183e65', '#8f1820'][act]
      : mage
        ? '#342761'
        : bare
          ? '#3b2521'
          : '#432331'
  const plate = hero
    ? '#697787'
    : lord
      ? ['#423239', '#334e68', '#29242f'][act]
      : mage
        ? '#45316a'
        : bare
          ? '#927965'
          : iron
  const trim =
    lord && act === 1 ? '#80cce3' : hero || lord || elite ? brass : mage ? '#bea5bc' : '#867365'
  const eye = hero ? '#fff6cb' : mage || (lord && act === 1) ? '#63eeff' : '#ff390b'
  const root = new T.Group(),
    body = new T.Group(),
    torso = new T.Group()
  shadow(root, 1.06)
  root.add(body)
  body.add(torso)
  const b = new Forge()
  // Waist, girdle, overlapping plates and the fluted helmet.
  b.band(0, -0.42, 0, 0.465, 0.295, 0.48, coat, 11, 0.78)
  b.band(0, -0.065, 0, 0.304, 0.319, 0.135, black, 12, 0.81)
  b.box(0, -0.06, -0.263, 0.15, 0.13, 0.04, trim)
  b.band(0, 0.05, 0, 0.292, 0.46, 0.393, plate, 10, 0.81)
  b.band(0, 0.443, 0, 0.46, 0.22, 0.13, plate, 10, 0.8)
  for (let i = 0; i < 3; i++)
    b.band(
      0,
      0.07 + i * 0.081,
      0,
      0.31 + 0.027 * i,
      0.354 + i * 0.027,
      0.075,
      bare ? bone : iron,
      10,
      0.88,
    )
  b.ball(0, 0.72, 0, 0.252, 0.29, 0.226, bare ? bone : mage ? black : plate)
  if (!bare && !mage) {
    b.band(0, 0.56, 0, 0.205, 0.253, 0.195, iron, 10, 1, 0, -0.042)
    b.band(0, 0.755, -0.021, 0.27, 0.23, 0.042, trim, 10, 1.06)
    b.rod([0, 0.55, -0.22], [0, 0.808, -0.294], 0.036, trim, 0.012)
    for (let i = -2; i <= 2; i++)
      b.box(i * 0.061, 0.597, -0.249 + Math.abs(i) * 0.012, 0.024, 0.112, 0.038, black)
    b.band(0, 0.98, 0, 0.13, 0, 0.14, steel, 7)
  } else if (mage) {
    b.band(0, 0.59, 0.032, 0.277, 0.274, 0.271, coat, 7, 1)
    b.band(0, 0.86, 0.03, 0.28, 0, 0.42, coat, 7, 1, 0, 0.13)
    b.tri([0, 1.01, -0.225], [-0.175, 0.61, -0.24], [0.175, 0.61, -0.24], black)
  } else {
    b.box(0, 0.52, -0.161, 0.225, 0.152, 0.085, '#bfaa8f')
    for (let j = -2; j < 3; j++) b.box(j * 0.036, 0.534, -0.212, 0.014, 0.068, 0.034, black)
  }
  if (lord || hero) crown(b, lord)
  if (lord && act > 0) {
    // The high priest's frozen aureole becomes a broken eclipse in the last hall.
    const tone = act === 1 ? '#73d8ff' : '#ff8a23'
    for (let i = 0; i < 32; i++) {
      const v = (a: number, r: number): V => [Math.sin(a) * r, 0.76 + Math.cos(a) * r, 0.46]
      const a = (i * tau) / 32,
        r = act === 1 ? 1.08 : 0.95
      b.rod(v(a, r), v(a + (tau * 0.97) / 32, r), 0.033, tone)
      if (i % 2 === 0)
        b.rod(v(a, r), v(a, r + (i % 4 ? 0.13 : 0.34)), 0.062, act === 1 ? '#77bcd6' : brass, 0)
      if (i % 4 === 0) glow(torso, ...v(a, r), tone, 0.55, 0.72)
    }
  }

  if (mage || lord) {
    b.band(0, -1.06, 0, 0.55, 0.29, 1.1, coat, 12, 0.9)
    for (let j = 0; j < 10; j++) {
      const a = j * 0.628,
        x = Math.cos(a),
        z = Math.sin(a)
      b.rod([x * 0.29, -0.06, z * 0.27], [x * 0.54, -1, z * 0.49], 0.012, trim)
    }
    b.band(0, -1, 0, 0.55, 0.53, 0.06, trim, 12, 0.9)
  }
  const arms: ReturnType<typeof place>[] = [],
    legs: ReturnType<typeof place>[] = []
  for (const sign of [-1, 1]) {
    const dx = sign * 0.103
    b.box(dx - 0.002, 0.736, -0.254, 0.115, 0.043, 0.026, black)
    if (!hero) glow(torso, dx, 0.751, -0.281, eye, 0.26, 1)
    if (lord) {
      if (act !== 1) antler(b, sign, act === 2 ? gold : bone)
      if (act === 2) {
        const base: V = [sign * 0.26, 0.25, 0.25]
        for (let i = 0; i < 8; i++) {
          const tip: V = [sign * (1.69 + 0.36 * Math.sin(i * 0.53)), 1.43 - i * 0.29, 0.68 + i * 0.05]
          const edge: V = [sign * 1.11, 0.93 - i * 0.22, 0.5]
          b.tri(base, edge, tip, i % 2 ? '#681621' : '#420f1d')
          b.tri(base, [tip[0] * 0.77, tip[1] - 0.34, tip[2]], tip, '#161318')
          b.rod(edge, tip, 0.036, brass, 0)
        }
      } else if (act === 1) {
        for (let i = 0; i < 6; i++)
          b.band(
            sign * (0.44 + 0.13 * i),
            0.09 - i * 0.12,
            0.25,
            0.14,
            0,
            0.91 - i * 0.053,
            '#5ba3d2',
            5,
            1,
            sign * 0.34,
            0.13,
          )
      } else {
        for (let j = 0; j < 13; j++) {
          const a = (j - 6) / 6
          b.ball(
            sign * (0.45 + 0.46 * Math.sin(j * 0.26)),
            0.2 - j * 0.08 + 0.38 * a * a,
            0.036,
            0.069,
            0.091,
            0.07,
            j % 2 ? iron : brass,
            6,
          )
        }
      }
    }
    if (!hero && !lord && !mage) {
      b.band(sign * 0.18, 0.783, 0, 0.091, 0, bare ? 0.26 : 0.44, trim, 6, 1, sign * 0.17, -0.05)
    }
    b.rod([0, 0.215, -0.36], [sign * 0.392, 0.485, -0.176], 0.029, trim)
    const a = new Forge()
    a.band(0, -0.44, 0, 0.085, 0.134, 0.43, bare ? bone : black, 7)
    a.band(0, -0.455, -0.03, 0.115, 0.091, 0.34, plate, 7, 0.91, 0, -0.25)
    a.ball(0, -0.462, -0.293, 0.122, 0.142, 0.118, bare ? bone : iron, 7)
    a.ball(0, 0.011, 0, bare ? 0.147 : 0.24, bare ? 0.152 : 0.2, bare ? 0.159 : 0.247, plate, 8)
    a.band(0, -0.094, 0, bare ? 0.146 : 0.247, bare ? 0.14 : 0.24, 0.046, trim, 8)
    if (!bare && !mage)
      for (let i = 0; i < 3; i++)
        a.band(sign * 0.089, 0.117, 0.122 * (i - 1), 0.064, 0, 0.19, trim, 6, 1, sign * 0.1)
    if (sign === 1 && (hero || (lord && act !== 1) || kind === 'guard')) {
      // Faceted blade extends forward from the moving hand.
      a.rod([0, -0.44, 0.067], [0, -0.44, -0.645], 0.055, brass)
      a.rod([-0.32, -0.425, -0.57], [0.32, -0.425, -0.57], 0.064, gold)
      const tip: V = [0, -0.33, -(hero ? 2.27 : 1.87)]
      const ridge: V = [0, -0.35, -0.738]
      for (const d of [-1, 1]) {
        const edge: V = [d * 0.148, -0.433, -0.836]
        a.tri(edge, tip, ridge, d > 0 ? steel : '#f8f3cf')
        a.tri([0, -0.43, -0.56], edge, ridge, trim)
        a.rod(edge, tip, 0.018, hero ? '#fff4b7' : '#a29b89', 0.008)
      }
      a.ball(0, -0.357, -0.57, 0.072, 0.08, 0.11, '#ed5509')
    } else if ((mage || (lord && act === 1)) && sign === 1) {
      a.rod([0, -1.48, -0.34], [0, 0.7, -0.34], 0.047, trim)
      a.band(0, 0.58, -0.34, 0.116, 0, 0.325, '#55e3ff', 6)
    } else if (!hero) {
      for (let i = -1; i <= 1; i++)
        a.rod([i * 0.062, -0.466, -0.34], [i * 0.084, -0.507, -0.67], 0.044, bone, 0)
    }
    arms.push(place(torso, a, sign * 0.436, 0.421, 0))
    const leg = new Forge()
    leg.band(0, -0.49, 0, 0.128, 0.164, 0.52, bare ? bone : black, 7, 1, 0, 0.09)
    leg.band(0, -0.961, 0.058, 0.086, 0.136, 0.52, plate, 7, 1, 0, -0.084)
    leg.band(0, -0.57, 0, 0.132, 0.16, 0.122, trim, 7)
    leg.box(0, -1.034, -0.063, 0.224, 0.157, 0.398, black)
    legs.push(place(body, leg, sign * 0.197, 0, sign * 0.061))
  }
  place(torso, b, 0, 0, 0)
  const cloth = new Forge()
  for (let i = -4; i <= 4; i++) {
    const x = i * 0.106,
      end = -0.77 + 0.14 * Math.sin(i * 7.7) + 0.04 * Math.abs(i)
    const strip = (t: number, k: number): V => [
      x * (1 + 0.32 * t) + k * 0.076 * (1 + 0.39 * t),
      0.52 + t * (end - 0.52),
      0.235 + t * (0.53 + 0.092 * Math.cos(i * 3.5)),
    ]
    for (let j = 0; j < 3; j++) {
      const l = j / 3,
        h = (j + 1) / 3
      cloth.quad(
        strip(l, -1),
        strip(h, -1),
        strip(h, 1),
        strip(l, 1),
        i % 2 ? coat : hero ? '#cc2226' : coat,
      )
    }
    if (Math.abs(i) === 3) cloth.rod(strip(0.07, 0), strip(0.93, 0), 0.018, trim)
  }
  if (hero) {
    const knot: V = [0, 0.12, 0.495]
    for (const d of [-1, 1]) {
      cloth.rod([d * 0.31, 0.37, 0.337], knot, 0.021, gold)
      cloth.rod(knot, [d * 0.21, -0.073, 0.59], 0.019, brass)
    }
    cloth.rod([0, 0.28, 0.428], [0, -0.39, 0.768], 0.032, gold, 0.004)
  }
  const cloak = place(torso, cloth, 0, 0, 0)
  cloak.visible = !bare
  const parts: ReturnType<typeof place>[] = []
  root.traverse((o) => {
    if (o instanceof T.Mesh && o.material instanceof T.ShaderMaterial) parts.push(o as typeof cloak)
  })
  return {
    root,
    pose(
      face: number,
      walk: number,
      t: number,
      action: number,
      combo: number,
      roll: number,
      flash: number,
      frozen: boolean,
    ) {
      body.position.y =
        1.056 +
        (mage ? 0.23 + Math.sin(t * 2.5) * 0.073 : Math.abs(Math.sin(walk)) * 0.048) +
        Math.sin(roll * Math.PI) * 0.34
      body.rotation.set(roll * Math.PI * 2, -face, 0, 'YXZ')
      const attack = Math.sin(action * Math.PI)
      torso.rotation.x = -0.038 + (bare ? -0.31 : 0) - attack * 0.29
      torso.rotation.y = hero
        ? combo === 3
          ? action * tau
          : (combo === 2 ? -1 : 1) * Math.sin(action * tau) * 0.85
        : attack * 0.26
      cloak.rotation.x = 0.01 + Math.sin(t * 3.1) * 0.068 - 0.09 * Math.abs(Math.sin(walk))
      for (let i = 0; i < 2; i++) {
        const d = i === 0 ? -1 : 1
        legs[i].rotation.x = d * Math.sin(walk) * 0.46
        arms[i].rotation.x =
          (hero ? 0.49 : 0.15) + attack * (hero ? 0.53 : 1.86) - d * Math.sin(walk) * 0.27
        arms[i].rotation.z = d * (0.145 + attack * 0.64)
        arms[i].rotation.y =
          i && hero ? -0.47 + (combo === 2 ? -1 : 1) * Math.sin(action * tau) * 0.65 : 0
      }
      for (const m of parts) {
        m.material.uniforms.flash.value = flash
        m.material.uniforms.ice.value = frozen ? 1 : 0
      }
    },
  }
}
