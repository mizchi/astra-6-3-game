import { length, reefs, chunk, seedsNear, themes, type Point, type Sea } from './world.ts'
import type { Run } from './stars.ts'
import type { Flight } from './flight.ts'

export function paint(canvas: HTMLCanvasElement, s: Sea, f: Flight, mini: boolean, run?: Run) {
  const size = mini ? 320 : 800
  if (canvas.width !== size) canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!
  const radius = mini ? 45 : 136
  const k = size / (2 * radius),
    half = size / 2
  const x = (p: Point) => (p.x - f.pos.x) * k + half,
    z = (p: Point) => (p.z - f.pos.z) * k + half
  function circle(u: number, v: number, r: number, paint: string) {
    ctx.beginPath()
    ctx.arc(u, v, r, 0, Math.PI * 2)
    ctx.fillStyle = paint
    ctx.fill()
  }
  function line(path: Point[], width: number, color: string, fill?: string) {
    ctx.beginPath()
    for (const p of path) ctx.lineTo(x(p), z(p))
    if (fill) {
      ctx.closePath()
      ctx.fillStyle = fill
      ctx.fill()
    }
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.stroke()
  }
  ctx.clearRect(0, 0, size, size)
  ctx.save()
  if (mini) {
    ctx.beginPath()
    ctx.arc(half, half, half - 19, 0, Math.PI * 2)
    ctx.clip()
  }
  ctx.strokeStyle = '#baf8fc30'
  ctx.lineWidth = 1
  for (let axis = 0; axis < size; axis += size / 8) {
    ctx.beginPath()
    ctx.moveTo(axis, 0)
    ctx.lineTo(axis, size)
    ctx.moveTo(0, axis)
    ctx.lineTo(size, axis)
    ctx.stroke()
  }
  for (let i = Math.floor((f.pos.x - radius) / chunk); i <= Math.ceil((f.pos.x + radius) / chunk); i++)
    for (let j = Math.floor((f.pos.z - radius) / chunk); j <= Math.ceil((f.pos.z + radius) / chunk); j++)
      for (const r of reefs(s.key, i, j)) {
        ctx.beginPath()
        ctx.ellipse(x(r), z(r), r.radius * k, r.radius * k * 0.76, 0, 0, Math.PI * 2)
        ctx.fillStyle = '#89b9a880'
        ctx.fill()
      }
  for (const a of s.islands)
    if (length(a.center, f.pos) < radius * 1.5 + a.radius) {
      line(a.path, mini ? 2.8 : 3, '#fff6b6', themes[a.biome].accent + 'c2')
      for (const seed of a.seeds) {
        circle(x(seed), z(seed), 7, '#144556')
        circle(x(seed), z(seed), 4, themes[seed.bit].accent)
      }
      if (!mini) {
        ctx.font = 'bold 19px Georgia'
        ctx.textAlign = 'center'
        ctx.fillStyle = '#fff'
        ctx.fillText(String(a.id), x(a.center), z(a.center) - 8)
      }
    }
  if (run) {
    for (const star of run.stars) {
      if (star.caught) continue
      const u = x(star.pos) - half,
        v = z(star.pos) - half
      const scale = Math.min(1, (half - 28) / (Math.hypot(u, v) || 1))
      circle(half + u * scale, half + v * scale, 11, '#874408')
      circle(half + u * scale, half + v * scale, 8, '#fff697')
    }
  } else
    for (const p of seedsNear(s, f.pos, radius * 1.42)) {
      circle(x(p), z(p), mini ? 7 : 6, '#fffbdf')
      circle(x(p), z(p), mini ? 5.65 : 4.75, themes[p.bit].accent)
    }
  line(f.trail, 3, '#fff7c7')
  line([f.pos, ...f.route], 2, '#76f3ff')
  ctx.translate(half, half)
  ctx.rotate(f.heading)
  ctx.beginPath()
  ctx.moveTo(0, -19)
  ctx.lineTo(13, 14)
  ctx.lineTo(0, 9)
  ctx.lineTo(-13, 14)
  ctx.closePath()
  ctx.fillStyle = '#ff5633'
  ctx.fill()
  ctx.lineWidth = 3
  ctx.strokeStyle = '#fffde3'
  ctx.stroke()
  ctx.restore()
  if (mini) {
    ctx.strokeStyle = '#fdefb681'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(half, half, half - 17, 0, Math.PI * 2)
    ctx.stroke()
    for (let i = 1; i < 36; i++) {
      const a = (i * Math.PI) / 18
      const d = i % 9 === 0 ? 18 : 8
      ctx.beginPath()
      ctx.moveTo(half + 151 * Math.sin(a), half + 151 * Math.cos(a))
      ctx.lineTo(half + (151 - d) * Math.sin(a), half + (151 - d) * Math.cos(a))
      ctx.stroke()
    }
  }
  ctx.fillStyle = '#fff4b4'
  ctx.textAlign = 'center'
  ctx.font = 'bold 25px Georgia'
  ctx.fillText('N', half, 31)
}
