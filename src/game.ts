// All distances are in metres in the plane of the piste. Rendering maps downhill s to -Z.
export type Course = {
  name: string
  light: 'day' | 'sunset' | 'night'
  length: number
  seed: number
  par: number
  gold: number
  bend: number
  interval: number
}
export const courses: Course[] = [
  {
    name: 'BLUE PEAK',
    light: 'day',
    length: 1400,
    seed: 68,
    par: 80,
    gold: 32000,
    bend: 1,
    interval: 96,
  },
  {
    name: 'EMBER RIDGE',
    light: 'sunset',
    length: 1800,
    seed: 91,
    par: 98,
    gold: 44000,
    bend: 1.7,
    interval: 88,
  },
  {
    name: 'NIGHTFALL',
    light: 'night',
    length: 2200,
    seed: 253,
    par: 116,
    gold: 56000,
    bend: 2.4,
    interval: 81,
  },
]
export type Marker = {
  kind: 'gate' | 'bolt' | 'ramp' | 'rock' | 'pine' | 'log' | 'ring'
  s: number
  x: number
  radius: number
}
export type Controls = { steer: number; jump: boolean; flip: boolean; boost: boolean }
export type GameEvent = {
  type: 'crash' | 'bolt' | 'gate' | 'ring' | 'near' | 'air' | 'trick' | 'landing' | 'boost' | 'finish'
  label?: string
  points?: number
}
type Trick = { kind: 'flip' | 'spin'; duration: number; time: number; dir: number }
export type Run = {
  course: Course
  markers: Marker[]
  next: number
  s: number
  x: number
  vx: number
  height: number
  vy: number
  time: number
  speed: number
  fuel: number
  boosting: boolean
  crash: number
  invulnerable: number
  compression: number
  trick: Trick | null
  airTime: number
  flips: number
  spins: number
  score: number
  gates: number
  rings: number
  tricks: number
  combo: number
  streak: number
  maxCombo: number
  jumpBuffer: number
  timeBonus: number
  finished: boolean
}

export const clamp = (v: number, min = 0, max = 1) => Math.max(min, Math.min(max, v))
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const halfWidth = 11
export const rampLength = 8
export const rampHeight = 1.9
export const ringHeight = 6.9
export const rampY = (t: number) => rampHeight * t * t
export const step = 1 / 120
const gravity = 21

export function random(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
export function center(c: Course, s: number) {
  return c.bend * (5.2 * Math.sin(s / 55) - 2.3 * Math.sin(s / 24))
}
export function markers(c: Course) {
  const rand = random(c.seed)
  const list: Marker[] = []
  function put(kind: Marker['kind'], s: number, offset: number, radius: number) {
    list.push({ kind, s, x: center(c, s) + offset, radius })
  }
  let last = 0
  for (let i = 0, s = 30; s < c.length - 65; i++, s += c.interval) {
    const side = i % 2 === 0 ? 1 : -1
    const lane = i === 0 ? 0 : side * (2 + rand() * 4)
    const jump = i % 3 !== 0 || (i > 0 && rand() < 0.45)
    const target = i === 0 ? 0 : jump ? -lane * 0.5 : -lane
    for (let j = 1; j <= 3; j++) put('bolt', s - 27 + j * 7, lerp(last, lane, j / 3), 1.38)
    put('gate', s, lane, 3.35)
    if (i > 0) put(i % 2 === 0 ? 'pine' : 'rock', s, -side * (3 + rand() * 3), 1.35)
    for (let j = 1; j <= 3; j++) put('bolt', s + 9 * j, lerp(lane, target, j / 3), 1.38)
    const lip = s + 39
    if (jump) {
      put('ramp', lip, target, 2.95)
      list.push({ kind: 'ring', x: center(c, lip) + target, s: lip + 17, radius: 2.68 })
      put('rock', lip - 4, side * 6, 1.55)
    } else {
      put('log', lip, target, 3.5)
      if (i > 0) put('pine', lip, side * 6, 1.6)
    }
    if (c.bend > 1 && i > 0) put(i % 2 ? 'pine' : 'rock', s + 20, -side * 7.8, 1.55)
    if (c.bend > 2 && i > 0) put('log', s + 59, side * 3, 3)
    last = target
  }
  return list.sort((a, b) => a.s - b.s)
}

export function newRun(course: Course): Run {
  return {
    course,
    markers: markers(course),
    next: 0,
    s: 0,
    x: 0,
    vx: 0,
    height: 0,
    vy: 0,
    time: 0,
    speed: 10,
    fuel: 45,
    boosting: false,
    crash: 0,
    invulnerable: 0,
    compression: 0,
    trick: null,
    airTime: 0,
    flips: 0,
    spins: 0,
    score: 0,
    gates: 0,
    rings: 0,
    tricks: 0,
    combo: 1,
    streak: 0,
    maxCombo: 1,
    jumpBuffer: 0,
    timeBonus: 0,
    finished: false,
  }
}
export function medal(run: Run) {
  const ratio = run.score / run.course.gold
  return ratio >= 1 ? 'GOLD' : ratio >= 0.65 ? 'SILVER' : ratio >= 0.35 ? 'BRONZE' : 'FINISH'
}
export function rampBelow(r: Run) {
  for (let i = r.next; i < r.markers.length; i++) {
    const m = r.markers[i]
    if (m.s > r.s + rampLength) break
    if (m.kind === 'ramp' && Math.abs(m.x - r.x) <= m.radius) return rampY(1 - (m.s - r.s) / rampLength)
  }
  return 0
}

export function advance(r: Run, input: Controls, emit: (e: GameEvent) => void) {
  if (r.finished) return
  function award(type: GameEvent['type'], base: number, charge: number, label?: string) {
    const points = base * r.combo
    r.score += points
    r.fuel = Math.min(100, r.fuel + charge)
    if (type !== 'bolt') {
      r.streak = 6.5
      r.combo = Math.min(5, r.combo + 1)
      r.maxCombo = Math.max(r.maxCombo, r.combo)
    }
    emit({ type, label, points })
  }
  function collide() {
    if (r.invulnerable > 0) return
    r.crash = 0.52
    r.invulnerable = 1.6
    r.speed = Math.max(5, r.speed * 0.32)
    r.vx *= 0.25
    r.boosting = false
    r.streak = 0
    r.combo = 1
    r.trick = null
    r.flips = r.spins = 0
    emit({ type: 'crash', label: 'WIPEOUT' })
  }
  function launch(v: number) {
    r.vy = v
    r.jumpBuffer = 0
    r.airTime = 0
    emit({ type: 'air' })
  }
  r.time += step
  r.crash = Math.max(0, r.crash - step)
  r.invulnerable = Math.max(0, r.invulnerable - step)
  r.compression = Math.max(0, r.compression - step * 4)
  r.streak = Math.max(0, r.streak - step)
  if (!r.streak) r.combo = 1
  const boost = input.boost && !r.crash && r.fuel > (r.boosting ? 0 : 4)
  if (boost && !r.boosting) emit({ type: 'boost' })
  r.boosting = boost
  if (boost) r.fuel = Math.max(0, r.fuel - 24 * step)
  r.speed = lerp(r.speed, boost ? 35 : 21, step * (boost ? 3 : 1.15))
  const steer = r.crash ? 0 : input.steer
  const ground = r.height <= rampBelow(r) + 0.001 && r.vy === 0
  r.vx = lerp(r.vx, steer * (boost ? 16 : 13), step * (ground ? 8 : 3.8))
  r.s = Math.min(r.course.length, r.s + r.speed * step)
  r.x += r.vx * step
  const mid = center(r.course, r.s)
  if (Math.abs(r.x - mid) > halfWidth) {
    const sign = Math.sign(r.x - mid)
    r.x = mid + sign * (halfWidth - 0.06)
    r.vx = -sign * 3
    r.speed = Math.max(6, r.speed - step * 65)
    if (!r.invulnerable) collide()
  }
  if (input.jump) r.jumpBuffer = 0.14
  else r.jumpBuffer = Math.max(0, r.jumpBuffer - step)
  const floor = rampBelow(r)
  if (ground && r.jumpBuffer && !r.crash) launch(9.45)
  while (r.next < r.markers.length && r.markers[r.next].s <= r.s) {
    const m = r.markers[r.next++]
    const d = Math.abs(r.x - m.x)
    if (m.kind === 'ramp') {
      if (d <= m.radius && r.height <= rampHeight + 0.01 && !r.crash) {
        r.height = rampHeight
        launch(13.8)
      }
    } else if (m.kind === 'bolt') {
      if (d <= m.radius && r.height < 2.6) award('bolt', 30, 5)
    } else if (m.kind === 'ring') {
      if (!r.crash && Math.hypot(d, r.height + 0.85 - ringHeight) < m.radius) {
        r.rings++
        award('ring', 260, 20, 'SKY RING')
      }
    } else if (m.kind === 'gate') {
      if (d <= m.radius && !r.crash) {
        r.gates++
        award('gate', 150, 10, 'GATE')
      }
    } else if (!r.invulnerable) {
      const h = m.kind === 'rock' ? 1.45 : m.kind === 'log' ? 0.95 : 5
      if (d <= m.radius && r.height < h) collide()
      else if (d <= m.radius + 0.85 && r.height < h + 0.9) award('near', 150, 8, 'CLOSE CALL')
    }
  }
  if (r.vy !== 0 || r.height > floor + 0.01) {
    r.airTime += step
    r.vy -= gravity * step
    r.height += r.vy * step
    const remaining = (r.vy + Math.sqrt(r.vy * r.vy + 2 * gravity * Math.max(0, r.height))) / gravity
    if (!r.trick && !r.crash) {
      if (input.flip && remaining > 0.59) r.trick = { kind: 'flip', duration: 0.58, time: 0, dir: 1 }
      else if (Math.abs(steer) > 0.35 && remaining > 0.42)
        r.trick = { kind: 'spin', duration: 0.41, time: 0, dir: Math.sign(steer) }
    }
    if (r.trick) {
      r.trick.time += step
      if (r.trick.time >= r.trick.duration) {
        if (r.trick.kind === 'flip') r.flips++
        else r.spins++
        r.trick = null
        emit({ type: 'trick' })
      }
    }
    if (r.height <= floor && r.vy < 0) {
      r.vy = 0
      r.trick = null
      if (r.airTime > 0.25) {
        r.compression = 1
        if (!r.crash && (r.spins || r.flips)) {
          const label = [
            r.flips === 2 ? 'DOUBLE FLIP' : r.flips ? 'BACKFLIP' : '',
            r.spins ? r.spins * 360 + '°' : '',
          ]
            .filter(Boolean)
            .join(' + ')
          r.tricks += r.flips + r.spins
          award('landing', 250 * r.flips + 180 * r.spins, 12, label)
        } else emit({ type: 'landing' })
      }
      r.flips = r.spins = r.airTime = 0
    }
  }
  r.height = Math.max(floor, r.height)
  if (r.s >= r.course.length) {
    r.timeBonus = Math.max(0, Math.round((r.course.par - r.time) * 120))
    r.score += r.timeBonus
    r.finished = true
    emit({ type: 'finish' })
  }
}
