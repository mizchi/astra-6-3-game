import { clamp, random } from '../game.ts'
import type { Point } from './types.ts'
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
export function inside(c: Point, p: Point, margin = 0.45) {
  const x = Math.abs(p.x - c.x),
    z = Math.abs(p.z - c.z)
  return Math.max(x, z) <= radius - margin && x + z <= radius * 2 - 3 - margin * 1.42
}
export function walk(c: Point, p: Point, dx: number, dz: number, open: boolean) {
  const ok = (v: Point) =>
    inside(c, v) || (open && Math.abs(v.x) < 2.12 && v.z <= c.z && v.z > c.z - gap)
  if (ok({ x: p.x + dx, z: p.z })) p.x += dx
  if (ok({ x: p.x, z: p.z + dz })) p.z += dz
}
export function confine(c: Point, p: Point) {
  let x = clamp(p.x - c.x, -8.85, 8.85),
    z = clamp(p.z - c.z, -8.85, 8.85)
  const k = Math.min(1, 15 / (Math.abs(x) + Math.abs(z) || 1))
  p.x = c.x + x * k
  p.z = c.z + z * k
}
