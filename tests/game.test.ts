import test from 'node:test'
import assert from 'node:assert/strict'
import { advance, courses, newRun, medal, type Run, type Controls, type GameEvent } from '../src/game.ts'
import { readRecord, replay } from '../src/replay.ts'

const idle = { steer: 0, boost: false, jump: false, flip: false }
function play(r: Run, until: number, controls: Partial<Controls> = {}) {
  const events: GameEvent[] = []
  while (r.time < until && !r.finished) {
    advance(r, { ...idle, ...controls }, (e) => events.push(e))
  }
  return events
}
test('the launch gate and three bolts are reachable with no steering', () => {
  const run = newRun(courses[0])
  play(run, 2)
  assert.equal(run.gates, 1)
  assert.equal(run.score, 240)
  assert.equal(run.combo, 2)
  assert.ok(run.fuel > 45)
})
test('a bar breaks the combo and slows the rider, but a timed jump clears it', () => {
  for (const jump of [false, true]) {
    const run = newRun(courses[0])
    run.markers = [{ kind: 'log', s: 10, x: 0, radius: 3 }]
    run.streak = 5
    run.combo = 3
    const events = play(run, 0.83, { jump })
    assert.equal(
      events.some((e) => e.type === 'crash'),
      !jump,
    )
    assert.equal(run.speed > 10, jump)
    assert.equal(run.combo, jump ? 4 : 1)
  }
})
test('a held flip scores once at landing, never at takeoff', () => {
  const run = newRun(courses[0])
  run.markers = []
  play(run, 0.05, { jump: true, flip: true })
  play(run, 0.84, { flip: true })
  assert.equal(run.score, 0)
  const events = play(run, 1, { flip: true })
  assert.equal(events.find((e) => e.type === 'landing')?.label, 'BACKFLIP')
  assert.equal(run.tricks, 1)
  assert.ok(run.score > 0)
})
test('the first ramp sends a rider through a sky ring with or without boost', () => {
  for (const boost of [false, true]) {
    const run = newRun(courses[0])
    const ramp = run.markers.find((m) => m.kind === 'ramp')!
    run.s = ramp.s - 10
    run.next = run.markers.indexOf(ramp)
    run.x = ramp.x
    run.speed = 21
    run.fuel = 100
    const events = play(run, 2, { flip: true, boost })
    assert.equal(events.filter((e) => e.label === 'SKY RING').length, 1)
    assert.ok(events.some((e) => e.label === 'DOUBLE FLIP'))
  }
})
for (const c of courses)
  test(c.name + ' can be completed in gold without collisions', () => {
    const r = newRun(c)
    let hits = 0
    while (!r.finished && r.time < c.par + 20) {
      const next = r.markers.slice(r.next).find((m) => ['bolt', 'ramp', 'gate'].includes(m.kind))
      const steer = next ? Math.max(-1, Math.min(1, (next.x - r.x - r.vx * 0.1) / 3)) : 0
      const bar = r.markers.slice(r.next).find((m) => m.kind === 'log')
      const jump = !!bar && bar.s - r.s < r.speed * 0.5 && bar.s - r.s > 3
      advance(r, { steer, jump, flip: true, boost: false }, (e) => {
        if (e.type === 'crash') hits++
      })
    }
    assert.ok(r.finished)
    assert.equal(medal(r), 'GOLD')
    assert.equal(hits, 0)
    const score = r.score
    advance(r, idle, () => assert.fail('event after goal'))
    assert.equal(r.score, score)
  })

test('flat jumps cannot score a sky ring', () => {
  const run = newRun(courses[0])
  const ramp = run.markers.find((m) => m.kind === 'ramp')!
  run.x = ramp.x
  run.s = ramp.s + 10
  run.next = run.markers.findIndex((m) => m.s > run.s)
  const events = play(run, 1, { jump: true })
  assert.equal(
    events.some((e) => e.label === 'SKY RING'),
    false,
  )
})

test('a persisted replay follows the original ride down to the tick despite different live input', () => {
  const c = courses[1],
    r = newRun(c)
  const recorder = replay(c, null)
  const positions: number[][] = []
  for (let i = 0; !r.finished; i++) {
    const input = {
      steer: i % 300 < 130 ? 1 : -1,
      boost: i % 450 < 230,
      jump: i % 200 === 0,
      flip: i % 120 < 60,
    }
    recorder.step(input)
    advance(r, input, () => {})
    positions.push([r.x, r.s, r.height])
  }
  const best = readRecord(JSON.stringify({ score: r.score, inputs: recorder.inputs }))
  const playback = replay(c, best)
  const ghost = playback.ghost!
  for (const pos of positions) {
    playback.step(idle)
    assert.deepEqual([ghost.x, ghost.s, ghost.height], pos)
  }
  assert.equal(ghost.score, r.score)
  assert.equal(ghost.finished, true)
  assert.equal(readRecord('{'), null)
  assert.equal(readRecord('{"score":10,"inputs":[38,14]}'), null)
})

test('boost and backflip alone are not enough for gold without steering', () => {
  const r = newRun(courses[0])
  play(r, 150, { flip: true, boost: true })
  assert.ok(r.finished)
  assert.notEqual(medal(r), 'GOLD')
})
