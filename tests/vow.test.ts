import assert from 'node:assert/strict'
import test from 'node:test'
import { ascend, blank, choose, countMarks, enter, save, tick } from '../src/vow/battle.ts'
import { dist, gate } from '../src/vow/dungeon.ts'
import { collect, equip, fresh, level, rollItem, stats } from '../src/vow/loot.ts'
import type { Battle, Input } from '../src/vow/types.ts'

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
function play(b: Battle) {
  const halls = new Set<number>()
  for (let i = 0; i < 60 * 220 && b.phase !== 'victory' && b.phase !== 'fallen'; i++) {
    halls.add(b.depth)
    if (b.phase === 'choice') {
      const before = b.traits.length
      choose(b, b.offers[0])
      assert.equal(b.traits.length, before + 1)
    }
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
