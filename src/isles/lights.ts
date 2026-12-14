import { Group } from 'three'
import { Batch, type Point as V } from '../landscape.ts'
import { type Island } from './world.ts'
import { ceiling } from './flight.ts'

const tau = 2 * Math.PI

// Folded five-point stars face the camera so the facets stay visible from above.
export function starlight(high: boolean) {
  const colors = high
    ? ['#f8ffff', '#15c6de', '#90fff8', '#52dfef']
    : ['#fffcd2', '#ffb025', '#ffec50', '#ffcf24']
  const b = new Batch()
  const point = (i: number, size = 1, depth = 0): V => {
    const r = (i % 2 ? 0.54 : 1.24) * size
    return [r * Math.sin((i * tau) / 10), r * Math.cos((i * tau) / 10), depth]
  }
  for (let i = 0; i < 10; i++) {
    b.tri([0, 0, -0.08], point(i, 1.16, -0.08), point(i + 1, 1.16, -0.08), '#c36619')
    b.tri([0, 0, -0.04], point(i, 1.1, -0.04), point(i + 1, 1.1, -0.04), '#fffbea')
    b.tri([0, 0, 0.5], point(i), point(i + 1), colors[i % 4])
  }
  for (let i = 0; i < 52; i++) {
    if (i % 13 > 9) continue
    const edge = (k: number, r: number): V => [
      r * Math.cos((tau * k) / 52),
      r * Math.sin((tau * k) / 52),
      0,
    ]
    b.quad(edge(i, 1.58), edge(i + 1, 1.58), edge(i + 1, 1.52), edge(i, 1.52), '#fff4a4')
  }
  return b.mesh(false)
}

export function sparks() {
  const b = new Batch()
  for (let i = 0; i < 15; i++) {
    const x = Math.cos(i * 2.4) * (1 + (i % 4) * 0.52)
    const y = Math.sin(i * 2.4) * (1 + (i % 4) * 0.52)
    const r = 0.1 + (i % 3) * 0.055
    const tone = i % 2 ? '#ffcb50' : '#fffede'
    for (const d of [1, -1])
      b.tri([x - r, y, 0], [x + r, y, 0], [x + d * r * 0.4, y + d * r * 2.5, 0], tone)
  }
  return b.mesh(false)
}

// Vertical dashes and drifting chevrons mark the edges of an inverted field.
export function updraft(a: Island) {
  const group = new Group()
  const edge = new Batch(),
    wind = new Batch()
  const top = ceiling - 0.7
  const path = a.path
  for (let i = 0; i < path.length; i++) {
    const p = path[i],
      q = path[(i + 1) % path.length]
    edge.quad([p.x, 1.15, p.z], [q.x, 1.15, q.z], [q.x, top, q.z], [p.x, top, p.z], '#6fffea')
    if (i % 4 === 0) {
      const h = ((i * 7.73) % (top - 1)) + 0.5
      wind.quad(
        [p.x - 0.045, h, p.z],
        [p.x + 0.045, h, p.z],
        [p.x + 0.045, h + 0.86, p.z],
        [p.x - 0.045, h + 0.86, p.z],
        '#eafffd',
      )
    }
    if (i % 13 === 0) {
      for (const d of [-1, 1])
        wind.quad(
          [p.x, top, p.z],
          [p.x + d * 0.42, top - 0.52, p.z],
          [p.x + d * 0.42, top - 0.72, p.z],
          [p.x, top - 0.2, p.z],
          '#bffff6',
        )
    }
  }
  const wall = edge.mesh(false)
  wall.material.transparent = true
  wall.material.opacity = 0.095
  wall.material.depthWrite = false
  group.add(wall, wind.mesh(false))
  return group
}
