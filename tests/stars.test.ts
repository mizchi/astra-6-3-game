import test from 'node:test'
import assert from 'node:assert/strict'
import { sea, weave, home, dissolve, length, type Sea, type Point } from '../src/isles/world.ts'
import { circle, fly, launch } from '../src/isles/flight.ts'
import { courses, practice, begin, advance, bestCourse, duration, type Run } from '../src/isles/stars.ts'

function archipelago() {
  const seaMap = sea(125)
  const f = launch(home)
  for (const p of [
    { x: 0, z: -8 },
    { x: -11, z: -6 },
    { x: 10, z: -11 },
  ]) {
    circle(f, p)
    for (let t = 0; t < 400 && f.route.length; t++) fly(f, seaMap, 1 / 60, home, false, () => {})
  }
  return seaMap
}
function rect(s: Sea, x: number, z: number, w: number, h: number) {
  return weave(s, [
    { x, z },
    { x: x + w, z },
    { x: x + w, z: z + h },
    { x, z: z + h },
  ])!.island
}

test('a temporary cut releases three stars per separate coastline and leaves the real sea intact', () => {
  const s = archipelago()
  const plans = courses(s)
  const bridge = bestCourse(plans, home)!
  assert.equal(bridge.island.id, 1)
  assert.equal(bestCourse(plans, { x: 300, z: 500 }), undefined)
  assert.equal(begin(plans.get(s.islands[1])!).stars.length, 3)
  const run = begin(bridge)
  assert.equal(run.stars.length, 6)
  assert.deepEqual(
    run.sea.islands.map((i) => i.biome),
    [2, 4],
  )
  assert.deepEqual(
    s.islands.map((i) => i.biome),
    [7, 7, 7],
  )
  assert.equal(s.taken.size, 3)
  assert.equal(run.sea.taken.size, 2)
  assert.equal(s.found, 2 | 8 | 128)
})
test('a second route between shores prevents an extra split', () => {
  const s = archipelago()
  const other = rect(s, -9, -6, 17, 2)
  assert.equal(courses(s).get(s.islands[0])!.shores.length, 1)
  dissolve(s, other)
  assert.equal(courses(s).get(s.islands[0])!.shores.length, 2)
})
test('connected land reverses gravity and stops the star clock, leaving resumes both', () => {
  const s = archipelago()
  const run = begin(courses(s).get(s.islands[2])!)
  const p = run.sea.islands[0].center
  run.flight = launch(p)
  const before = run.stars.map((star) => ({ ...star.pos }))
  advance(run, 1 / 60, { x: 1, z: 0 }, false)
  for (let i = 0; i < 90; i++) advance(run, 1 / 60, home, false)
  assert.equal(run.elapsed, 0)
  assert.ok(run.flight.height > 7)
  assert.deepEqual(
    run.stars.map((star) => star.pos),
    before,
  )
  for (let i = 0; i < 120; i++) advance(run, 1 / 60, { x: 0, z: 1 }, false)
  assert.ok(run.elapsed > 0.8)
  assert.ok(run.flight.height < 4)
  assert.notDeepEqual(
    run.stars.map((star) => star.pos),
    before,
  )
  assert.equal(run.flight.trail.length, 1)
})
function pursue(run: Run, dt: number, next: () => Point) {
  for (let i = 0; i < 20 / dt && !run.finished; i++) {
    const p = next()
    advance(run, dt, { x: p.x - run.flight.pos.x, z: p.z - run.flight.pos.z }, false)
  }
}
test('the starting six stars are catchable with steering or taps, even at low frame rates', () => {
  for (const dt of [1 / 60, 0.08]) {
    const s = archipelago()
    const run = begin(bestCourse(courses(s), home)!)
    const closest = () =>
      run.stars
        .filter((q) => !q.caught)
        .sort((a, b) => length(a.pos, run.flight.pos) - length(b.pos, run.flight.pos))[0]
    if (dt < 0.05) pursue(run, dt, () => closest().pos)
    else
      for (let i = 0; i < 250 && !run.finished; i++) {
        if (!run.target) run.target = closest()
        advance(run, dt, home, false)
      }
    assert.equal(run.score, 6)
    assert.equal(run.finished, true)
    assert.ok(run.elapsed < duration)
  }
})
test('the clock waits for input, expires once and a new run starts fresh', () => {
  const s = archipelago()
  const course = bestCourse(courses(s), home)!
  const run = begin(course)
  for (let i = 0; i < 300; i++) advance(run, 0.05, home, false)
  assert.equal(run.elapsed, 0)
  assert.equal(run.finished, false)
  pursue(run, 0.05, () => ({ x: 0, z: 800 }))
  assert.equal(run.finished, true)
  assert.equal(run.elapsed, duration)
  assert.equal(run.score, 0)
  assert.equal(begin(course).elapsed, 0)
})
test('high stars on long straight coasts are reachable between the corner points', () => {
  const s = sea(125)
  const core = rect(s, -4, -12, 8, 8)
  rect(s, -12, -9, 9, 7)
  const east = rect(s, 3, -13, 9, 6)
  const run = begin(courses(s).get(east)!)
  assert.equal(run.course.shores[0], core)
  for (let i = 0; !run.finished && i < 500; i++) {
    run.target = run.stars.find((star) => !star.caught)
    advance(run, 1 / 60, home, false)
  }
  assert.equal(run.score, 3)
})
test('staying over the middle of a long shore suspends the clock too', () => {
  const s = sea(125)
  rect(s, -4, -12, 8, 8)
  rect(s, -12, -9, 9, 7)
  const east = rect(s, 3, -13, 9, 6)
  const run = begin(courses(s).get(east)!)
  run.flight = launch({ x: 0, z: -4 })
  advance(run, 0.02, { x: 1, z: 0 }, false)
  advance(run, 0.8, home, false)
  assert.equal(run.elapsed, 0)
  assert.ok(run.flight.height > 7)
})
test('all practice courses can be cleared, including the split with both high and low stars', () => {
  for (const size of [3, 6, 9] as const) {
    const r = begin(practice(size))
    assert.equal(r.stars.length, size)
    if (size === 9) assert.equal(new Set(r.stars.map((q) => q.height)).size, 2)
    for (let i = 0; i < 400 && !r.finished; i++) {
      if (!r.target)
        r.target = r.stars
          .filter((q) => !q.caught)
          .sort((a, b) => length(a.pos, r.flight.pos) - length(b.pos, r.flight.pos))[0]
      advance(r, 0.05, home, true)
    }
    assert.equal(r.score, size)
  }
})
