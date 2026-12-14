import {
  along,
  component,
  dissolve,
  length,
  sea,
  home,
  seedsNear,
  weave,
  type Island,
  type Point,
  type Sea,
} from './world.ts'
import { ceiling, circle, cruise, fly, launch, type Flight } from './flight.ts'

export type Course = { source: Sea; island: Island; shores: Island[] }
export type Star = {
  path: Point[]
  distances: number[]
  offset: number
  pos: Point
  height: number
  caught: boolean
}
export type Run = {
  sea: Sea
  course: Course
  flight: Flight
  stars: Star[]
  target?: Star
  started: boolean
  elapsed: number
  score: number
  finished: boolean
}
export type RecordFlight = { score: number; elapsed: number }
export const duration = 10

// Each independent group gets a track on one of its shores near the cut.
// Pre-marking the cut lets the normal flood fill find alternate routes.
export function courses(s: Sea) {
  const plans = new Map<Island, Course>()
  for (const [island, neighbours] of s.links) {
    if (!neighbours.length) continue
    const visited = new Set([island])
    const shores: Island[] = []
    for (const start of neighbours) {
      if (visited.has(start)) continue
      component(s, start, visited)
      shores.push(start)
    }
    plans.set(island, { source: s, island, shores })
  }
  return plans
}

export function bestCourse(plans: Map<Island, Course>, p: Point) {
  let best: Course | undefined
  let nearest = Infinity
  for (const plan of plans.values()) {
    const d = length(p, plan.island.center)
    if (d > plan.island.radius + 32) continue
    if (
      !best ||
      plan.shores.length > best.shores.length ||
      (plan.shores.length === best.shores.length && d < nearest)
    ) {
      best = plan
      nearest = d
    }
  }
  return best
}

// Arc length keeps the stars equally spaced even on hand-drawn loops.
export function orbit(star: Star, t: number) {
  const { path, distances, offset } = star
  const perimeter = distances[path.length]
  const d = (offset + t * Math.min(3.6, perimeter / 11) + perimeter) % perimeter
  let i = 0
  while (i + 1 < path.length && distances[i + 1] <= d) i++
  return along(
    path[i],
    path[(i + 1) % path.length],
    (d - distances[i]) / (distances[i + 1] - distances[i] || 1),
  )
}

// Sample courses use the same opening seeds, circular paths and connectivity as free flight.
export function practice(size: 3 | 6 | 9) {
  const s = sea(125)
  const f = launch(home)
  const marks: Point[] = seedsNear(s, home, 16)
  if (size === 9) marks.push({ x: 1, z: 4 }, { x: 21, z: -12 })
  for (const p of marks) {
    circle(f, p)
    weave(s, f.route.slice(0, -1))
    f.pos = f.route[0]
  }
  return courses(s).get(s.islands[size === 3 ? 2 : 0])!
}

export function begin(course: Course): Run {
  const original = course.source
  // Paths and seeds are immutable. Simulate the cut on a copy, never on the save.
  const s = sea(original.key)
  s.islands = original.islands.map((a) => ({ ...a }))
  s.taken = new Set(original.taken)
  dissolve(
    s,
    s.islands.find((a) => a.id === course.island.id)!,
  )
  const stars: Star[] = []
  for (const shore of course.shores) {
    const a = s.islands.find((a) => a.id === shore.id)!
    const path = a.path
    const distances = [0]
    for (let i = 0; i < path.length; i++)
      distances.push(distances[i] + length(path[i], path[(i + 1) % path.length]))
    const height = s.links.get(a)!.length ? ceiling : cruise
    for (let i = 0; i < 3; i++) {
      const offset = ((i + 0.18) * distances[path.length]) / 3
      const star = { path, distances, offset, height, caught: false, pos: path[0] }
      star.pos = orbit(star, 0)
      stars.push(star)
    }
  }
  return {
    sea: s,
    course,
    flight: launch(course.island.center),
    stars,
    started: false,
    elapsed: 0,
    score: 0,
    finished: false,
  }
}

export function advance(run: Run, dt: number, dir: Point, boost: boolean) {
  if (run.finished) return
  const f = run.flight
  if (dir.x || dir.z) run.target = undefined
  if (!run.started && !run.target && !dir.x && !dir.z && !f.route.length) return
  run.started = true
  // Substeps prevent a boosted glider from jumping through a star or a narrow field.
  while (dt > 0 && !run.finished) {
    const step = Math.min(1 / 60, dt)
    dt -= step
    if (run.target) f.route = [run.target.pos]
    fly(f, run.sea, step, dir, boost)
    if (!f.lifted) run.elapsed = Math.min(duration, run.elapsed + step)
    for (const star of run.stars) {
      if (star.caught) continue
      star.pos = orbit(star, run.elapsed)
      if (length(f.pos, star.pos) > 2.25 || Math.abs(star.height - f.height) > 2.3) continue
      star.caught = true
      run.score++
      if (run.target === star) {
        run.target = undefined
        f.route = []
      }
    }
    run.finished = run.score === run.stars.length || run.elapsed >= duration
  }
}
