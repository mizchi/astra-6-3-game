import assert from 'node:assert/strict'
import test from 'node:test'
import {
  ascend,
  blank,
  choose,
  countMarks,
  enter,
  save,
  tick,
  switchForm,
  pickRoute,
} from '../src/vow/battle.ts'
import { options, branches } from '../src/vow/skills.ts'
import { arena, dist, gate } from '../src/vow/dungeon.ts'
import { collect, equip, fresh, level, rollItem, stats } from '../src/vow/loot.ts'
import type { Battle, Input, Trait, Route } from '../src/vow/types.ts'

function frames(b: Battle, n: number, input: Partial<Input> = {}) {
  for (let i = 0; i < n; i++) tick(b, { ...blank, ...input }, 1 / 60)
}
test('a fresh chamber waits for input and keeps its gate shut until cleared', () => {
  const b = enter(fresh(76))
  frames(b, 240)
  assert.equal(b.seconds, 0)
  assert.equal(b.player.hp, b.stats.hp)
  frames(b, 170, { move: { x: 0, z: -1 } })
  assert.ok(b.player.z > gate(0).z)
  assert.equal(b.depth, 0)
})
test('a slain enemy leaves its marks on the ground and the explosion reaches a neighbour', () => {
  const b = enter(fresh(12))
  b.foes = b.foes.slice(0, 2)
  const [a, q] = b.foes
  Object.assign(a, { x: 0, z: 5, hp: 1 })
  Object.assign(q, { x: 0, z: 3.4, cd: 10 })
  frames(b, 10, { attack: true })
  assert.equal(b.ash.length, 1)
  assert.ok(countMarks(b) > 0)
  const hp = q.hp
  frames(b, 1, { burst: true })
  assert.ok(q.hp < hp)
  assert.equal(b.ash.length, 0)
  assert.equal(countMarks(b), 0)
})
test('a roll through a closing melee telegraph grants three marks instead of damage', () => {
  const b = enter(fresh(19))
  b.foes = b.foes.slice(0, 1)
  const enemy = b.foes[0]
  Object.assign(enemy, { x: 0, z: 4.75, cd: 0 })
  frames(b, 1, { attack: true })
  assert.equal(enemy.signal?.type, 'claw')
  frames(b, 27)
  frames(b, 1, { dash: true })
  frames(b, 9)
  assert.equal(b.player.hp, b.stats.hp)
  assert.equal(enemy.marks, 3)
  assert.ok(b.events.some((e) => e.type === 'parry'))
})
test('frost costs spirit, freezes a nearby group and cannot be spammed', () => {
  const b = enter(fresh(1))
  b.player.z = 0
  frames(b, 1, { frost: true })
  assert.ok(b.player.soul < 21)
  const count = b.foes.filter((f) => f.frozen > 0).length
  assert.ok(count > 2)
  frames(b, 30, { frost: true })
  assert.equal(b.events.filter((e) => e.type === 'frost').length, 1)
})
test('a better drop equips automatically, old gear can be restored and checkpoints stay independent', () => {
  const b = enter(fresh(1))
  const i = rollItem(b, true, false)
  const j = { ...i, power: i.power + 3 }
  collect(b, i)
  const old = save(b)
  collect(b, j)
  assert.equal(b.gear[i.slot], j)
  assert.equal(old.gear[i.slot], i)
  equip(b, 0)
  assert.equal(b.gear[i.slot], i)
  assert.deepEqual(b.stats, stats(old))
  assert.equal(old.bag.length, 0)
})
test('the second and third act warn before an eruption, which can be avoided by leaving', () => {
  for (const depth of [3, 6]) {
    const b = enter({ ...fresh(123), depth })
    frames(b, 1, { attack: true })
    while (!b.omens.length && b.seconds < 4) frames(b, 1)
    assert.ok(b.omens.length > 0)
    const marker = b.omens[0]
    assert.ok(dist(marker, b.player) < 0.1)
    frames(b, 80, { move: { x: 1, z: 0 } })
    assert.ok(dist(marker, b.player) > marker.radius)
    assert.ok(!b.omens.includes(marker))
  }
})
function play(b: Battle, path: Route = 'crypt', plan: Trait[] = []) {
  const halls = new Set<number>()
  for (let i = 0; i < 60 * 220 && b.phase !== 'victory' && b.phase !== 'fallen'; i++) {
    halls.add(b.depth)
    if (b.phase === 'choice') {
      const before = b.traits.length
      choose(b, plan[b.depth] ?? b.offers[0])
      assert.equal(b.traits.length, before + 1)
    }
    if (b.phase === 'route') pickRoute(b, path)
    const hazard =
      b.foes.some(
        (f) => f.signal && f.signal.left < 0.17 && dist(f.signal, b.player) < f.signal.radius + 0.25,
      ) || b.omens.some((q) => q.left < 0.13 && dist(b.player, q) < q.radius)
    frames(b, 1, {
      attack: true,
      burst: countMarks(b) >= 3,
      frost: b.foes.some((f) => dist(b.player, f) < 4),
      dash: hazard,
      heal: b.player.hp < b.stats.hp * 0.53,
    })
    b.events.length = 0
  }
  return halls
}
test('a pilot can clear all nine halls and carry spoils into a harder pilgrimage', () => {
  const b = enter(fresh(125))
  assert.equal(play(b).size, 9)
  assert.equal(b.phase, 'victory')
  assert.ok(b.kills >= 90)
  assert.ok(level(b.xp) > 5)
  const next = ascend(b)
  assert.equal(next.loop, 1)
  assert.deepEqual(next.gear, b.gear)
  assert.equal(next.depth, 0)
  assert.ok(next.foes[0].hp > enter(fresh(125)).foes[0].hp)
})
test('a fallen pilgrim can retry the original encounter from a clean checkpoint', () => {
  const start = fresh(1),
    b = enter(start)
  frames(b, 1, { attack: true })
  frames(b, 2000)
  assert.equal(b.phase, 'fallen')
  assert.equal(b.player.hp, 0)
  const next = enter(start)
  assert.equal(next.player.hp, next.stats.hp)
  assert.equal(next.kills, 0)
})
test('all skill allocations lead to eight choices, including mixed schools with exclusive capstones', () => {
  const seen = new Set<string>()
  function explore(build: Trait[]) {
    const key = [...build].sort().join()
    if (seen.has(key)) return
    seen.add(key)
    const open = options(build)
    assert.equal(new Set(build).size, build.length)
    assert.ok(open.length > 0)
    assert.ok(!build.includes('pyre') || !build.includes('harvest'))
    assert.ok(!build.includes('shatter') || !build.includes('mirror'))
    assert.ok(!build.includes('after') || !build.includes('reaper'))
    if (build.length < 8) for (const t of open) explore([...build, t])
  }
  explore([])
  assert.deepEqual(options([]), ['echo', 'lance', 'haste'])
  assert.equal(new Set(branches([]).map((n) => n.key)).size, 15)
  assert.equal(
    branches(['echo', 'inferno', 'leech', 'pyre']).find((n) => n.key === 'harvest')?.state,
    'sealed',
  )
})
function duel(ranged = false) {
  const b = enter({ ...fresh(555), traits: ['lance'], ranged })
  b.foes = b.foes.slice(0, 1)
  Object.assign(b.foes[0], { x: 0, z: ranged ? -1 : 4.6, hp: 1200, max: 1200, cd: 30 })
  return b
}
test('melee hitstop only on contact, with the strongest pause on the third strike', () => {
  const b = duel()
  frames(b, 60, { attack: true })
  assert.deepEqual(
    b.events.filter((e) => e.type === 'hitstop').map((e) => e.size),
    [0.036, 0.036, 0.086],
  )
  const miss = duel()
  miss.foes[0].z = -2
  frames(miss, 20, { attack: true, move: { x: 1, z: 0 } })
  assert.ok(miss.events.some((e) => e.type === 'slash'))
  assert.ok(!miss.events.some((e) => e.type === 'hitstop'))
})
test('distant volleys split, travel and home, or focus on one target without hitstop', () => {
  const b = duel(true)
  const f = b.foes[0]
  b.foes.push({ ...f, id: 12, x: -3 }, { ...f, id: 13, x: 3 })
  frames(b, 8, { attack: true })
  assert.equal(b.player.z, 5.8)
  assert.equal(new Set(b.missiles.map((m) => m.target)).size, 3)
  assert.ok(b.foes.every((q) => q.hp === q.max))
  f.x = 4
  frames(b, 30)
  assert.ok(b.foes.every((q) => q.hp < q.max))
  const single = duel(true)
  frames(single, 60, { attack: true })
  assert.deepEqual(
    single.events.filter((e) => e.type === 'salvo').map((e) => e.size),
    [3, 3, 5],
  )
  frames(single, 30)
  assert.equal(single.events.filter((e) => e.type === 'spark').length, 11)
  assert.ok(!single.events.some((e) => e.type === 'hitstop'))
  switchForm(single)
  assert.equal(save(single).ranged, false)
})
test('the map choice changes terrain, enemies, elite spoils, shrines, summons and boss volleys', () => {
  for (const path of ['crypt', 'spire'] as const) {
    const crypt = path === 'crypt'
    const b = enter({ ...fresh(53), depth: 1, routes: [path], traits: ['echo'] })
    assert.equal(arena(b).narrow, crypt)
    assert.equal(
      b.foes.some((f) => f.kind === 'seer'),
      !crypt,
    )
    assert.equal(rollItem(b, false, true).slot, crypt ? 'blade' : 'seal')
    if (!crypt) {
      Object.assign(b.player, b.shrines[0], { hp: 10, freeze: 2 })
      frames(b, 1, { attack: true })
      assert.equal(b.shrines.length, 2)
      assert.ok(b.player.hp > 10)
      assert.equal(b.player.freeze, 0)
    }
    const boss = enter({ ...save(b), depth: 2 })
    const lord = boss.foes[0]
    const count = boss.foes.length
    Object.assign(lord, { hp: lord.max / 2, cd: 0, casts: 1 })
    frames(boss, 1, { attack: true })
    assert.equal(boss.foes.length, count + (crypt ? 0 : 2))
    assert.equal(lord.signal?.type, 'nova')
    frames(boss, 58)
    assert.equal(boss.bolts.length, crypt ? 12 : 6)
  }
})
test('an alternate ranged route reaches the next pilgrimage and resets its skill and map choices', () => {
  const b = enter(fresh(48))
  play(b, 'spire', ['lance', 'ice', 'shatter', 'echo', 'haste', 'vigor', 'leech', 'inferno'])
  assert.equal(b.phase, 'victory')
  assert.deepEqual(b.routes, ['spire', 'spire', 'spire'])
  assert.equal(b.ranged, true)
  const next = ascend(b)
  assert.deepEqual(next.routes, [])
  assert.deepEqual(next.traits, [])
  assert.equal(next.ranged, false)
})
test('each lord telegraphs a different escape path before the extra impacts', () => {
  for (const [depth, casts, n] of [
    [2, 0, 2],
    [5, 1, 2],
    [8, 0, 4],
  ]) {
    const b = enter({ ...fresh(14), depth })
    const f = b.foes[0]
    Object.assign(f, { cd: 0, casts, x: 0, z: b.player.z - 3 })
    frames(b, 1, { attack: true })
    assert.ok(f.signal)
    assert.equal(b.omens.length, n)
    assert.ok(b.omens.every((o) => o.left > f.signal!.left))
    if (depth === 2) assert.ok(b.omens.every((o) => Math.abs(o.x) < 0.01))
    if (depth === 5) assert.ok(b.omens.every((o) => Math.abs(o.x) > 3))
    if (depth === 8) assert.ok(b.omens.every((o) => Math.abs(dist(f, o) - 5.9) < 0.01))
  }
})
test('burning ground, rapid ignition and defensive ice change when to spend a cooldown', () => {
  const b = duel()
  b.traits = ['echo', 'inferno', 'pyre']
  b.foes[0].marks = 2
  frames(b, 1, { attack: true, burst: true })
  const hp = b.foes[0].hp
  b.player.pending = false
  frames(b, 26)
  assert.ok(b.foes[0].hp < hp)
  const c = duel()
  c.traits = ['echo', 'leech', 'harvest', 'lance', 'storm', 'mirror']
  c.ash = [{ x: 0, z: 0, life: 5, marks: 2 }]
  frames(c, 1, { attack: true, burst: true })
  assert.equal(c.player.burst, 0.55)
  c.bolts = [{ x: 0, z: 0, time: 1, vx: 1, vz: 1, damage: 1 }]
  c.foes[0].z = 1
  frames(c, 1, { frost: true })
  assert.equal(c.bolts.length, 0)
  assert.equal(c.player.burst, 0)
  assert.ok(dist(c.player, c.foes[0]) < 2)
})
test('a delayed shadow marks foes left behind, while a perfect counter refreshes the roll', () => {
  const b = duel()
  b.traits = ['haste', 'thorns', 'after']
  frames(b, 1, { dash: true, move: { x: 1, z: 0 } })
  frames(b, 32)
  assert.equal(b.foes[0].marks, 2)
  assert.ok(dist(b.player, b.foes[0]) > 3)
  const c = duel()
  c.traits = ['haste', 'vigor', 'reaper']
  const f = c.foes[0]
  f.cd = 0
  frames(c, 1, { move: { x: 0, z: -1 } })
  frames(c, 24)
  frames(c, 1, { dash: true })
  frames(c, 12)
  assert.ok(f.hp < f.max)
  assert.equal(c.player.cooldown, 0)
})
