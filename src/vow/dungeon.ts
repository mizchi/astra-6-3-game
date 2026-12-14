import { clamp, random } from '../game.ts'
import type { Point, Save, Route } from './types.ts'
export const acts = ['灰の修道院', '霜葬の地下聖堂', '蝕の玉座']
export const lords = ['鎖を喰らう者、ゴル', '凍星の司祭、セラ', '虚ろな冠、ヴァルド']
export const radius = 9.6
export const gap = 25
export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
export function dir(a: Point, b: Point) {
  return Math.atan2(b.x - a.x, a.z - b.z)
}
export function step(p: Point, angle: number, d: number): Point {
  return { x: p.x + Math.sin(angle) * d, z: p.z - Math.cos(angle) * d }
}
export function hall(seed: number, depth: number) {
  const r = random(seed + depth * 547)
  return { x: depth % 3 === 0 ? 0 : (r() > 0.5 ? 1 : -1) * (1.5 + r() * 2), z: -depth * gap }
}
export function gate(depth: number) {
  return { x: 0, z: -depth * gap - radius }
}
export const aisle = 4.6
type Bounds = Point & { narrow?: boolean }
export function inside(c: Bounds, p: Point, margin = 0.45) {
  const x = Math.abs(p.x - c.x),
    z = Math.abs(p.z - c.z)
  return (
    (!c.narrow || x <= aisle - margin) &&
    Math.max(x, z) <= radius - margin &&
    x + z <= radius * 2 - 3 - margin * 1.42
  )
}
export function walk(c: Bounds, p: Point, dx: number, dz: number, open: boolean) {
  const ok = (v: Point) =>
    inside(c, v) || (open && Math.abs(v.x) < 2.12 && v.z <= c.z && v.z > c.z - gap)
  if (ok({ x: p.x + dx, z: p.z })) p.x += dx
  if (ok({ x: p.x, z: p.z + dz })) p.z += dz
}
export function confine(c: Bounds, p: Point) {
  const limit = c.narrow ? aisle - 0.6 : 8.85
  let x = clamp(p.x - c.x, -limit, limit),
    z = clamp(p.z - c.z, -8.85, 8.85)
  const k = Math.min(1, 15 / (Math.abs(x) + Math.abs(z) || 1))
  p.x = c.x + x * k
  p.z = c.z + z * k
}

export const routes: Record<Route, { names: string[]; encounter: string; boon: string }> = {
  crypt: {
    names: ['殉教者の墓廊', '氷棺の回廊', '亡王の納骨堂'],
    encounter: '狭い石棺の間を亡者と重衛が押し寄せる。精鋭から希少以上の聖剣。',
    boon: '狂乱時の増援を封じる',
  },
  spire: {
    names: ['星読みの鐘楼', '白夜の天文台', '日蝕の尖塔'],
    encounter: '広場の四方から星詠みが狙う。青い泉で生命と霜環を回復。精鋭から希少以上の指輪。',
    boon: 'ボスの弾数を半減し、地脈の噴出を止める',
  },
}
export function itinerary(b: Save) {
  return b.routes[Math.floor(b.depth / 3)] as Route | undefined
}
export function branch(b: Save) {
  return b.depth % 3 === 1 ? itinerary(b) : undefined
}
export function arena(b: Save) {
  return { ...hall(b.seed, b.depth), narrow: branch(b) === 'crypt' }
}
