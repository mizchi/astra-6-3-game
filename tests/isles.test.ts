import test from 'node:test'
import assert from 'node:assert/strict'
import {
  count,
  dissolve,
  home,
  length,
  reefs,
  regionAt,
  sea,
  type Seed,
  seedsNear,
  weave,
} from '../src/isles/world.ts'
import { circle, cut, fly, launch } from '../src/isles/flight.ts'

function box(x: number, z: number, w: number, h: number) {
  return [
    { x, z },
    { x: x + w, z },
    { x: x + w, z: z + h },
    { x, z: z + h },
  ]
}
test('a tapped seed becomes an island, then intersecting orbits exchange their colours', () => {
  const s = sea(27),
    f = launch(home)
  for (const seed of seedsNear(s, home, 16)) {
    circle(f, seed)
    for (let t = 0; t < 500 && f.route.length; t++) fly(f, s, 1 / 60, home, false, () => {})
  }
  assert.deepEqual(
    s.islands.map((i) => i.biome),
    [7, 7, 7],
  )
  assert.equal(count(s), 3)
  assert.equal(seedsNear(s, home, 16).length, 0)
  dissolve(s, s.islands[0])
  assert.deepEqual(
    s.islands.map((i) => i.biome),
    [2, 4],
  )
  assert.equal(seedsNear(s, home, 16)[0].bit, 1)
})
test('crossings conduct through empty bridges and dissolve restores separate species', () => {
  const s = sea(22)
  const a = weave(s, box(-2, -10, 4, 4))!,
    b = weave(s, box(8, -13, 4, 5))!
  assert.equal(weave(s, box(-4, -12, 8, 8)), null)
  const bridge = weave(s, box(1, -9, 8, 2))!
  assert.equal(bridge.linked, 3)
  assert.equal(a.island.biome, 5)
  assert.equal(b.island.biome, 5)
  dissolve(s, bridge.island)
  assert.equal(a.island.biome, 1)
  assert.equal(b.island.biome, 4)
})
test('two neighbouring suns cancel and a third restores the windmills', () => {
  const s = sea(125)
  const f = launch({ x: -312, z: 155 })
  const patch = seedsNear(s, f.pos, 18)
  for (const [index, id] of ['-20/9', '-20/8', '-20/10'].entries()) {
    const seed = patch.find((q) => q.id === id)!
    assert.equal(seed.bit, 1)
    circle(f, seed)
    for (let ticks = 0; f.route.length && ticks < 540; ticks++) fly(f, s, 1 / 60, home, false, () => {})
    assert.equal(s.islands.length, index + 1)
    for (const island of s.islands) assert.equal(island.biome, index === 1 ? 0 : 1)
  }
})
test('a hand flown loop closes, but cutting or exceeding the thread leaves no permanent path', () => {
  const s = sea(78),
    f = launch(home)
  for (const [x, z, n] of [
    [1, 0, 24],
    [0, -1, 70],
    [-1, 0, 48],
    [0, 1, 70],
    [1, 0, 28],
  ]) {
    for (let j = 0; j < n; j++) fly(f, s, 1 / 60, { x, z }, false, () => {})
  }
  assert.equal(s.islands[0]?.biome, 1)
  for (let i = 0; i < 600; i++) fly(f, s, 1 / 60, { x: 1, z: 0 }, true, () => {})
  assert.ok(f.distance <= 118)
  cut(f)
  assert.equal(f.distance, 0)
})
test('the same world exists on return from distant coasts', () => {
  const a = sea(7519),
    p = { x: 50000, z: -4900 }
  const before = seedsNear(a, p, 80)
  assert.ok(before.length > 8)
  assert.deepEqual(seedsNear(sea(a.key), p, 80), before)
  assert.notDeepEqual(reefs(a.key, 171, 4), reefs(132, 171, 4))
})
test('unweaving the middle island splits a chain and frees just its seed', () => {
  const s = sea(125)
  const sun = weave(s, box(-4, -12, 8, 8))!
  const leaf = weave(s, box(-12, -9, 9, 7))!
  const bloom = weave(s, box(3, -13, 9, 6))!
  assert.equal(bloom.island.biome, 7)
  dissolve(s, sun.island)
  assert.equal(leaf.island.biome, 2)
  assert.equal(bloom.island.biome, 4)
  assert.equal(count(s), 5)
})

test('a voyage reaches different climates with different seed distributions', () => {
  const s = sea(125)
  const climates = new Set<string>()
  let matching = 0,
    total = 0
  for (let i = -18; i <= 18; i++) {
    const p = { x: i * 168, z: 0 }
    const region = regionAt(s.key, p)
    climates.add(region.name)
    for (const seed of seedsNear(s, p, 64)) {
      const fav = regionAt(s.key, seed).favourite
      if (!fav) continue
      total++
      if (fav === seed.bit) matching++
    }
  }
  assert.equal(climates.size, 5)
  assert.ok(matching / total > 0.55)
})
test('all eight biomes can coexist in the starting sea using only circular flights', () => {
  const s = sea(125),
    f = launch(home)
  const visit = (seed: Seed) => {
    circle(f, seed)
    for (let i = 0; f.route.length && i < 4000; i++) fly(f, s, 1 / 60, home, true, () => {})
    assert.ok(!f.route.length)
  }
  for (const p of seedsNear(s, home, 16)) visit(p)
  for (const mask of [0, 3, 6, 5, 1, 2, 4]) {
    const seeds = seedsNear(s, home, 290).filter((p) => s.islands.every((a) => length(a.center, p) > 17))
    if ([1, 2, 4].includes(mask)) {
      visit(seeds.find((p) => p.bit === mask)!)
    } else {
      const a = seeds.find((p) =>
        seeds.some((q) => p !== q && length(p, q) < 12.9 && (p.bit ^ q.bit) === mask),
      )!
      const b = seeds.find((q) => a !== q && length(a, q) < 12.9 && (a.bit ^ q.bit) === mask)!
      visit(a)
      visit(b)
    }
    assert.equal(s.islands.at(-1)?.biome, mask)
  }
  assert.equal(count(s), 8)
  assert.equal(new Set(s.islands.map((a) => a.biome)).size, 8)
})
