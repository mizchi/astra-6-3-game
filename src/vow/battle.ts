import { random } from '../game.ts'
import { arena, branch, itinerary, gate, dist, dir, step, walk, confine } from './dungeon.ts'
import { collect, refresh, stats, level, rollItem } from './loot.ts'
import { options } from './skills.ts'
import type { Route, Battle, Save, Point, Attack, Foe, Input, Kind, Pulse, Trait } from './types.ts'

export const blank: Input = {
  move: { x: 0, z: 0 },
  attack: false,
  dash: false,
  heal: false,
  burst: false,
  frost: false,
}
const tau = Math.PI * 2
export function save(b: Save): Save {
  const { seed, depth, kills, xp, seconds, loop, gear, traits, bag, routes, ranged } = b
  return {
    seed,
    depth,
    kills,
    xp,
    seconds,
    loop,
    ranged,
    routes: [...routes],
    gear: { ...gear },
    traits: [...traits],
    bag: [...bag],
  }
}
export function enter(data: Save): Battle {
  const build = stats(data)
  const b: Battle = {
    ...save(data),
    stats: build,
    rng: random(data.seed + data.depth * 919 + data.loop * 10013),
    omens: [],
    missiles: [],
    fields: [],
    scorch: 0,
    shrines:
      branch(data) === 'spire' ? [-Math.PI / 2, 0, Math.PI / 2].map((a) => step(arena(data), a, 6)) : [],
    omenTime: 2.3,
    phase: 'ready',
    offers: [],
    next: 1,
    slain: 0,
    spawn: 0,
    wave: 0,
    foes: [],
    bolts: [],
    ash: [],
    events: [],
    drops: [],
    player: {
      x: 0,
      z: arena(data).z + 5.8,
      hp: build.hp,
      soul: 65,
      flasks: 2,
      face: 0,
      walk: 0,
      combo: 0,
      swing: 0,
      swingTime: 0,
      strike: 0,
      roll: 0,
      dash: { x: 0, z: 0 },
      origin: { x: 0, z: 0 },
      cooldown: 0,
      burst: 0,
      freeze: 0,
      drink: 0,
      invincible: 0,
      hit: 0,
      pending: false,
    },
  }
  wave(b)
  return b
}
const emit = (b: Battle, p: Point, type: Pulse, size?: number, text?: string, angle?: number) => {
  b.events.push({ x: p.x, z: p.z, type, size, text, angle })
}
function spawn(b: Battle, kind: Kind, p: Point, elite = false) {
  const tier = b.depth
  const size = { hollow: 0.87, seer: 1, guard: 1.24, lord: 2.05 }[kind] * (elite ? 1.16 : 1)
  const hp = Math.ceil(
    { hollow: 43, seer: 52, guard: 123, lord: 1460 + tier * 65 }[kind] *
      (1 + tier * 0.22) *
      (elite ? 1.7 : 1) *
      (1 + b.loop * 0.85) *
      (kind === 'lord' ? 1 + tier * 0.13 : 1 + tier * 0.04),
  )
  const f: Foe = {
    ...p,
    id: b.next++,
    kind,
    size,
    hp,
    max: hp,
    face: dir(p, b.player),
    walk: 0,
    cd: 0.35 + b.rng() * 0.6,
    signal: null,
    casts: 0,
    marks: 0,
    frozen: 0,
    flash: 0,
    elite,
    enraged: false,
  }
  b.foes.push(f)
  if (b.phase === 'fight') emit(b, p, 'seal', 1.15)
}
function wave(b: Battle) {
  const center = arena(b)
  const boss = b.depth % 3 === 2
  if (boss) spawn(b, 'lord', { x: center.x, z: center.z - 2.4 })
  const route = branch(b)
  const count = boss
    ? 2 + Math.floor(b.depth / 3)
    : 5 + (route === 'crypt' ? 3 : b.depth % 3) + Math.floor(b.depth / 3) + b.wave
  for (let i = 0; i < count; i++) {
    const a = ((i + 0.5) / count - 0.5) * (b.wave ? tau : 4.4)
    const p = step(center, a, b.wave ? 7.6 : 3.3 + b.rng() * 2.8)
    confine(center, p)
    let kind: Kind = 'hollow'
    if (route === 'spire') {
      if (i % 2 === 1) kind = 'seer'
    } else if (route === 'crypt') {
      if (i === 1 || i === count - 2) kind = 'guard'
    } else if (!boss) {
      if (i === 1 && (b.depth > 0 || b.wave)) kind = 'guard'
      else if (i === Math.floor(count / 2) || (i === 3 && b.depth > 3)) kind = 'seer'
    }
    spawn(b, kind, p, b.wave > 0 && i === 1)
  }
}
export function choose(b: Battle, trait: Trait) {
  if (b.phase !== 'choice' || !b.offers.includes(trait)) return
  b.traits.push(trait)
  if (trait === 'lance') b.ranged = true
  refresh(b)
  b.offers = []
  b.phase = b.depth % 3 === 0 ? 'route' : 'clear'
}
export function pickRoute(b: Battle, route: Route) {
  if (b.phase !== 'route') return
  b.routes[Math.floor(b.depth / 3)] = route
  b.phase = 'clear'
}
export function switchForm(b: Battle) {
  if (!b.traits.includes('lance')) return
  b.ranged = !b.ranged
  b.player.pending = false
  b.player.combo = 0
}
export function nextHall(b: Battle) {
  if (b.phase !== 'clear' || b.depth >= 8) return
  const next = enter({ ...b, depth: b.depth + 1 })
  next.player.hp = Math.min(next.stats.hp, b.player.hp + Math.round(next.stats.hp * 0.22))
  next.player.soul = Math.max(50, b.player.soul)
  next.player.flasks = Math.min(3, b.player.flasks + 1)
  Object.assign(b, next)
}
export function ascend(b: Battle) {
  return enter({
    ...save(b),
    seed: b.seed + 37,
    depth: 0,
    loop: b.loop + 1,
    traits: [],
    routes: [],
    ranged: false,
  })
}
function damage(b: Battle, f: Foe, base: number, mark = 0, push = 0) {
  if (f.hp <= 0) return
  const p = b.player
  const critical = b.rng() < b.stats.critical
  const multiplier =
    (f.frozen > 0 && b.traits.includes('ice') ? 1.5 : 1) *
    (f.hp < f.max * 0.3 && b.traits.includes('reaper') ? 2 : 1)
  const n = Math.round(base * (critical ? 1.85 : 1) * (0.93 + 0.14 * b.rng()) * multiplier)
  f.hp -= n
  f.flash = 0.115
  f.marks = Math.min(3, f.marks + mark)
  if (push && f.kind !== 'lord' && !f.signal) {
    Object.assign(f, step(f, dir(p, f), push))
    confine(arena(b), f)
  }
  emit(b, f, critical ? 'crit' : 'impact', f.size, '' + n)
  if (f.hp > 0) return
  b.kills++
  b.slain++
  const boss = f.kind === 'lord'
  const old = level(b.xp)
  b.xp += boss ? 85 : f.elite ? 42 : f.kind === 'guard' ? 21 : 12
  if (level(b.xp) !== old) {
    refresh(b)
    p.hp = Math.min(p.hp + 18, b.stats.hp)
    emit(b, p, 'level', 3, 'LV. ' + level(b.xp))
  }
  if (b.kills % 14 === 0) p.flasks = Math.min(3, p.flasks + 1)
  p.hp = Math.min(b.stats.hp, p.hp + Math.min(b.stats.drain, 5))
  p.soul = Math.min(100, p.soul + 5)
  if (f.marks) b.ash.push({ x: f.x, z: f.z, marks: f.marks, life: 6 })
  emit(b, f, 'death', f.size)
  if (boss || f.elite || b.slain === 2 || b.rng() < 0.105) {
    const item = rollItem(b, boss, f.elite)
    b.drops.push({ x: f.x, z: f.z, item, time: 0 })
  }
}
export const countMarks = (b: Battle) =>
  b.ash.reduce((n, q) => n + q.marks, 0) + b.foes.reduce((n, q) => n + q.marks, 0)
function ignite(b: Battle) {
  const p = b.player
  const hot = [...b.ash, ...b.foes.filter((f) => f.marks && f.hp > 0)].map((f) => ({
    x: f.x,
    z: f.z,
    marks: f.marks,
  }))
  if (!hot.length || p.burst > 0) return
  p.burst = b.ash.length && b.traits.includes('harvest') ? 0.55 : 1.65
  b.ash = []
  for (const f of b.foes) f.marks = 0
  const radius = b.traits.includes('inferno') ? 4 : 2.95
  const marks = hot.reduce((sum, f) => sum + f.marks, 0)
  if (b.traits.includes('leech')) p.hp = Math.min(b.stats.hp, p.hp + marks * 2)
  for (const q of hot) {
    emit(b, q, 'ember', radius)
    if (b.traits.includes('pyre')) b.fields.push({ x: q.x, z: q.z, type: 'pyre', left: 3, radius: 2.6 })
  }
  emit(b, p, 'rain', 2, marks > 2 ? marks + ' 連鎖' : undefined)
  for (const f of b.foes) {
    let weight = 0
    for (const q of hot) if (dist(q, f) < radius + 0.27 * f.size) weight += 0.68 + 0.78 * q.marks
    if (weight > 0) damage(b, f, Math.min(weight, 9) * b.stats.damage * b.stats.blast, 0, 0.26)
  }
}
export const frostCost = (b: Battle) => (b.traits.includes('ice') ? 25 : 45)
function frost(b: Battle) {
  const p = b.player
  if (p.soul < frostCost(b) || p.freeze > 0) return
  p.freeze = 4.5
  p.soul -= frostCost(b)
  emit(b, p, 'frost', 6.1)
  if (b.traits.includes('mirror') && b.bolts.length) {
    b.bolts = []
    p.burst = 0
    emit(b, p, 'parry', 2, '月の鏡')
  }
  for (const f of b.foes)
    if (dist(f, p) < 6.1 + 0.35 * f.size) {
      if (f.kind !== 'lord') {
        f.signal = null
        if (b.traits.includes('storm'))
          Object.assign(f, step(f, dir(f, p), Math.max(0, dist(f, p) - 1.6)))
      }
      f.frozen = f.kind === 'lord' ? 0.46 : 1.9
      damage(b, f, b.stats.damage * 0.76, 1)
    }
}
function hurt(b: Battle, n: number, by?: Foe) {
  const p = b.player
  if (p.invincible > 0) {
    if (p.roll > 0 && by) {
      by.marks = 3
      p.soul = Math.min(100, p.soul + 14)
      emit(b, p, 'parry', 1.7, '見切り')
      if (b.traits.includes('reaper')) {
        p.cooldown = 0
        emit(b, by, 'slash', 2, '3')
        damage(b, by, b.stats.damage * 2)
      }
    }
    return
  }
  const amount = Math.max(1, Math.round(n * (1 - b.stats.armor) * (1 + b.loop * 0.25)))
  p.hp = Math.max(0, p.hp - amount)
  p.hit = 0.28
  p.invincible = 0.43
  emit(b, p, 'wound', 1.1, '−' + amount)
  if (!p.hp) b.phase = 'fallen'
}

function attack(b: Battle, f: Foe) {
  const boss = f.kind === 'lord'
  const d = dist(f, b.player)
  if (f.cd > 0 || d > (boss ? 9 : f.kind === 'seer' ? 10 : f.kind === 'guard' ? 3.65 : 1.85)) return
  const moves: Attack[][] = [
    ['slam', 'nova', 'slam', 'stars'],
    ['volley', 'stars', 'nova', 'stars'],
    ['nova', 'volley', 'stars', 'slam'],
  ]
  const type: Attack = boss
    ? moves[Math.floor(b.depth / 3)][f.casts++ % 4]
    : f.kind === 'guard'
      ? 'slam'
      : f.kind === 'seer'
        ? 'volley'
        : 'claw'
  const radius =
    type === 'stars'
      ? 2.6
      : type === 'nova'
        ? 4.8
        : type === 'volley'
          ? 0.85
          : type === 'claw'
            ? 1.35
            : boss
              ? 3.4
              : 2.1
  const duration =
    { claw: 0.57, volley: 0.91, slam: 0.94, stars: 1.15, nova: 1.22 }[type] * (f.enraged ? 0.78 : 1)
  const angle = dir(f, b.player)
  const target =
    type === 'stars'
      ? b.player
      : type === 'nova' || type === 'volley'
        ? f
        : step(f, angle, Math.min(d, boss ? 4 : type === 'claw' ? 1.1 : 2))
  f.signal = { x: target.x, z: target.z, type, radius, angle, duration, left: duration }
  if (boss) {
    // Secondary impacts target the cast location, so a planned escape stays safe.
    const echo = (where: Point, r: number, delay: number) => {
      const span = duration + delay
      b.omens.push({ x: where.x, z: where.z, radius: r, angle, type, left: span, duration: span })
    }
    if (b.depth === 2 && type === 'slam') {
      echo(step(f, angle, 6.7), 2.3, 0.25)
      echo(step(f, angle, 9.5), 1.9, 0.45)
    }
    if (b.depth === 5 && type === 'stars') {
      for (const side of [-1, 1]) echo(step(target, angle + (side * Math.PI) / 2, 3.8), 2, 0.18)
    }
    if (b.depth === 8 && type === 'nova') {
      for (let i = 0; i < 4; i++) echo(step(f, angle + (i * tau) / 4, 5.9), 2.35, 0.51)
    }
  }
  f.face = angle
}
function foeTurn(b: Battle, f: Foe, dt: number) {
  f.flash = Math.max(0, f.flash - dt)
  if (f.frozen > 0) {
    f.frozen -= dt
    return
  }
  const boss = f.kind === 'lord',
    p = b.player
  if (boss && f.hp <= f.max * 0.5 && !f.enraged) {
    f.enraged = true
    emit(b, f, 'seal', 4, '狂乱')
    if (itinerary(b) !== 'crypt')
      for (const sign of [-1, 1]) {
        const q = step(f, sign * 1.57, 3.5)
        confine(arena(b), q)
        spawn(b, b.depth > 3 ? 'seer' : 'hollow', q)
      }
  }
  if (f.signal) {
    const a = f.signal
    a.left -= dt
    if (a.left > 0) return
    const power = 1 + b.depth * 0.135 + (f.elite ? 0.25 : 0)
    if (a.type === 'volley' || (a.type === 'nova' && boss)) {
      const full = a.type === 'nova' ? 12 : boss ? 7 : b.depth > 2 ? 3 : 1
      const num = boss && itinerary(b) === 'spire' ? Math.ceil(full / 2) : full
      for (let i = 0; i < num; i++) {
        const angle = a.angle + (i - (num - 1) / 2) * (a.type === 'nova' ? tau / num : 0.25)
        const speed = boss ? 7.4 : 6.6
        b.bolts.push({
          x: f.x,
          z: f.z,
          vx: Math.sin(angle) * speed,
          vz: -Math.cos(angle) * speed,
          time: 2.9,
          damage: (boss ? 20 : 12) * power,
        })
      }
    }
    if (a.type !== 'volley') {
      emit(b, a, 'ash', a.radius)
      const dodged = p.roll > 0 && p.roll < 0.31 && p.roll > 0.1 && dist(a, p.origin) < a.radius + 0.23
      if (dodged || dist(a, p) < a.radius + 0.23)
        hurt(b, (boss ? 36 : f.kind === 'guard' ? 21 : 11) * power, f)
    }
    f.signal = null
    f.cd = boss ? (f.enraged ? 0.55 : 0.9) : f.kind === 'seer' ? 1.72 : 1.03
    return
  }
  f.cd -= dt
  const d = dist(f, p)
  f.face = dir(f, p)
  const speed = { hollow: 2.44, seer: 1.9, guard: 1.88, lord: 2.42 }[f.kind] * (f.enraged ? 1.42 : 1)
  const keep = f.kind === 'seer' ? 6.1 : boss ? 2.4 : f.kind === 'guard' ? 1.9 : 1.1
  if (d > keep) {
    const n = dt * speed
    const q = step(f, f.face, n)
    f.x = q.x
    f.z = q.z
    f.walk += dt * 8
  }
  for (const other of b.foes) {
    if (other === f || other.hp <= 0) continue
    const distance = dist(other, f),
      overlap = (other.size + f.size) * 0.52 - distance
    if (overlap > 0) {
      const q = step(f, dir(other, f), Math.min(overlap * 0.5, dt * 4))
      f.x = q.x
      f.z = q.z
    }
  }
  confine(arena(b), f)
  attack(b, f)
}

function salvo(b: Battle, finisher: boolean) {
  const p = b.player
  const targets = b.foes
    .filter((f) => f.hp > 0 && dist(f, p) <= 10)
    .sort((a, c) => Math.cos(p.face - dir(p, c)) - Math.cos(p.face - dir(p, a)))
  if (!targets.length) return
  const count = finisher ? 5 : 3
  const origin = { x: p.x, z: p.z }
  emit(b, p, 'salvo', count)
  for (let i = 0; i < count; i++) {
    const f = targets[i % targets.length]
    const spread = (i - (count - 1) / 2) * (finisher ? 2.65 : 3.45)
    const bend = step(p, p.face + Math.PI / 2, spread)
    const d = dist(p, f)
    b.missiles.push({
      ...origin,
      origin,
      bend: step(bend, dir(p, f), d * 0.35),
      target: f.id,
      time: 0,
      duration: 0.15 + d / 29 + i * 0.039,
      power: 0.34 * b.stats.damage,
      trail: [origin],
    })
  }
}
function missiles(b: Battle, dt: number) {
  b.missiles = b.missiles.filter((m) => {
    const target =
      b.foes.find((f) => f.id === m.target && f.hp > 0) ?? b.foes.find((f) => f.hp > 0 && dist(f, m) < 5)
    if (!target) return false
    m.target = target.id
    m.time += dt
    const t = Math.min(1, m.time / m.duration)
    for (const k of ['x', 'z'] as const)
      m[k] = (1 - t) ** 2 * m.origin[k] + 2 * t * (1 - t) * m.bend[k] + t * t * target[k]
    m.trail.push({ x: m.x, z: m.z })
    if (m.trail.length > 10) m.trail.shift()
    if (t < 1) return true
    const shards = target.frozen > 0 && b.traits.includes('shatter')
    damage(b, target, m.power, b.traits.includes('echo') ? 2 : 1)
    b.player.soul = Math.min(100, b.player.soul + 2)
    emit(b, target, 'spark', shards ? 2.7 : 0.7)
    if (shards)
      for (const other of b.foes)
        if (other !== target && dist(other, target) < 2.7) damage(b, other, m.power)
    return false
  })
}
function fields(b: Battle, dt: number) {
  b.scorch -= dt
  if (b.scorch <= 0) {
    b.scorch = 0.4
    for (const f of b.foes)
      if (b.fields.some((q) => q.type === 'pyre' && dist(q, f) < q.radius))
        damage(b, f, b.stats.damage * 0.42)
  }
  b.fields = b.fields.filter((q) => {
    q.left -= dt
    if (q.left > 0) return true
    if (q.type === 'after') {
      emit(b, q, 'slash', q.radius, '3')
      for (const f of b.foes) if (dist(f, q) < q.radius) damage(b, f, b.stats.damage * 1.4, 2)
    }
    return false
  })
  b.shrines = b.shrines.filter((q) => {
    if (dist(q, b.player) > 1.2) return true
    b.player.hp = Math.min(b.stats.hp, b.player.hp + Math.ceil(b.stats.hp * 0.15))
    b.player.freeze = 0
    b.player.soul = Math.min(100, b.player.soul + 45)
    emit(b, q, 'heal', 1.9, '星の泉')
    return false
  })
}
function strike(b: Battle) {
  const p = b.player
  const finisher = p.combo === 3
  if (b.ranged) return salvo(b, finisher)
  const reach = finisher ? 3.4 : 2.8
  let hits = 0
  emit(b, p, 'slash', reach, '' + p.combo, p.face)
  for (const f of b.foes) {
    if (f.hp <= 0 || dist(f, p) > reach + 0.36 * f.size) continue
    if (!finisher && Math.cos(p.face - dir(p, f)) < -0.12 && dist(p, f) > 1.18) continue
    damage(b, f, b.stats.damage * (finisher ? 1.72 : 1), b.traits.includes('echo') ? 2 : 1, 0.18)
    p.soul = Math.min(100, p.soul + 7)
    hits++
  }
  if (hits) emit(b, p, 'hitstop', finisher ? 0.086 : hits > 1 ? 0.051 : 0.036)
}
function pilot(b: Battle, input: Input, dt: number) {
  const p = b.player,
    c = arena(b)
  for (const key of [
    'cooldown',
    'invincible',
    'strike',
    'roll',
    'hit',
    'burst',
    'freeze',
    'drink',
  ] as const)
    p[key] = Math.max(0, p[key] - dt)
  p.soul = Math.min(100, p.soul + dt * 2.6)
  if (input.heal && p.flasks && p.drink === 0 && p.hp < b.stats.hp) {
    p.flasks--
    p.drink = 2.8
    p.hp = Math.min(b.stats.hp, p.hp + Math.ceil(b.stats.hp * 0.47))
    emit(b, p, 'heal', 1.5, '回復')
  }
  let dx = input.move.x,
    dz = input.move.z
  const direct = !!(dx || dz)
  let closest: Foe | undefined
  for (const f of b.foes) if (!closest || dist(f, p) < dist(closest, p)) closest = f
  const enemy = b.foes.find((f) => f.id === input.target) ?? closest
  if (input.dash && p.cooldown <= 0) {
    const a = direct ? Math.atan2(dx, -dz) : p.face
    p.origin = { x: p.x, z: p.z }
    p.dash = step({ x: 0, z: 0 }, a, 1)
    p.roll = 0.31
    p.cooldown = b.traits.includes('haste') ? 0.63 : 0.93
    p.invincible = 0.39
    p.pending = false
    p.swing = 0
    emit(b, p, 'roll', 1)
    if (b.traits.includes('after')) b.fields.push({ ...p.origin, type: 'after', left: 0.5, radius: 3.2 })
    if (b.traits.includes('thorns')) {
      for (const f of b.foes)
        if (dist(f, p) < 4.8 && Math.cos(dir(p, f) - a) > 0.65) damage(b, f, b.stats.damage, 1)
    }
  }
  if (p.roll > 0) {
    walk(c, p, p.dash.x * dt * 15, p.dash.z * dt * 15, b.phase === 'clear')
    return
  }
  if (input.burst) ignite(b)
  if (input.frost) frost(b)
  if (input.attack && enemy) {
    const d = dist(p, enemy)
    if (!direct && d > (b.ranged ? 7.8 : 2.1 + 0.35 * enemy.size)) {
      dx = enemy.x - p.x
      dz = enemy.z - p.z
    }
    if (p.strike === 0 && (direct || d <= (b.ranged ? 9 : 2.55 + 0.35 * enemy.size))) {
      p.face = dir(p, enemy)
      p.combo = p.swing > -0.44 ? (p.combo % 3) + 1 : 1
      p.swingTime = (p.combo === 3 ? 0.48 : 0.34) / b.stats.speed
      p.strike = p.swing = p.swingTime
      p.pending = true
    }
  } else if (!direct && input.attack && b.phase === 'clear') {
    dx = Math.abs(p.x) > 0.3 ? -p.x : 0
    dz = Math.abs(p.x) > 0.3 ? 0 : -1
  }
  p.swing -= dt
  if (p.pending && p.swing <= p.swingTime * 0.68) {
    p.pending = false
    strike(b)
  }
  if (dx || dz) {
    const a = Math.atan2(dx, -dz)
    if (p.swing <= 0) p.face = a
    const speed = (p.swing > 0 ? 2.8 : 5.85) * dt
    p.walk += dt * 11
    walk(c, p, Math.sin(a) * speed, -Math.cos(a) * speed, b.phase === 'clear')
  }
}
export function tick(b: Battle, input: Input, dt: number) {
  if (b.phase === 'ready') {
    if (!input.attack && !input.frost && !input.dash && !input.move.x && !input.move.z) return
    b.phase = 'fight'
  }
  if (b.phase !== 'fight' && b.phase !== 'clear') return
  b.seconds += dt
  pilot(b, input, dt)
  if (b.phase === 'clear') {
    if (b.player.z < gate(b.depth).z - 3.6) nextHall(b)
    return
  }
  fields(b, dt)
  missiles(b, dt)
  for (const f of b.foes) if (f.hp > 0) foeTurn(b, f, dt)
  b.foes = b.foes.filter((f) => f.hp > 0)
  if (b.depth >= 3 && b.foes.length && !(b.depth % 3 === 2 && itinerary(b) === 'spire')) {
    b.omenTime -= dt
    if (b.omenTime <= 0) {
      const duration = b.depth >= 6 ? 0.92 : 1.14
      const a = b.player
      b.omens.push({
        x: a.x,
        z: a.z,
        angle: 0,
        radius: b.depth >= 6 ? 2.65 : 2.2,
        type: 'stars',
        left: duration,
        duration,
      })
      b.omenTime = b.depth >= 6 ? 3.3 : 4.6
    }
  }
  b.omens = b.omens.filter((o) => {
    o.left -= dt
    if (o.left > 0) return true
    emit(b, o, b.depth < 3 || b.depth >= 6 ? 'ash' : 'frost', o.radius)
    if (dist(b.player, o) < o.radius + 0.18) hurt(b, b.depth >= 6 ? 58 : 36)
    return false
  })
  for (const bolt of b.bolts) {
    bolt.x += bolt.vx * dt
    bolt.z += bolt.vz * dt
    bolt.time -= dt
    if (dist(bolt, b.player) < 0.61) {
      hurt(b, bolt.damage)
      bolt.time = 0
    }
  }
  b.bolts = b.bolts.filter((q) => q.time > 0)
  b.ash = b.ash.filter((q) => (q.life -= dt) > 0)
  if (b.player.hp <= 0) return
  const clear = !b.foes.length && (b.depth % 3 === 2 || b.wave === 1)
  b.drops = b.drops.filter((drop) => {
    drop.time += dt
    if (!clear && (drop.time < 0.45 || (dist(b.player, drop) > 2.3 && drop.time < 4))) return true
    collect(b, drop.item)
    return false
  })
  if (!b.foes.length) {
    if (!clear) {
      if (!b.spawn) b.spawn = 1.1
      b.spawn -= dt
      if (b.spawn <= 0) {
        b.wave++
        wave(b)
      }
    } else {
      b.bolts = []
      b.ash = []
      b.omens = []
      b.fields = []
      b.shrines = []
      b.missiles = []
      b.offers = options(b.traits)
      b.phase = b.depth === 8 ? 'victory' : b.offers.length ? 'choice' : 'clear'
    }
  }
}
