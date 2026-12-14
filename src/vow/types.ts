// Coordinates are metres on the XZ plane. North (-Z) always points up the screen.
export type Point = { x: number; z: number }
export type Kind = 'hollow' | 'seer' | 'guard' | 'lord'
export type Attack = 'claw' | 'volley' | 'slam' | 'stars' | 'nova'
export type Warning = Point & {
  type: Attack
  radius: number
  left: number
  duration: number
  angle: number
}
export type Foe = Point & {
  id: number
  kind: Kind
  size: number
  hp: number
  max: number
  face: number
  walk: number
  cd: number
  signal: Warning | null
  casts: number
  marks: number
  frozen: number
  flash: number
  elite: boolean
  enraged: boolean
}
export type Bolt = Point & { vx: number; vz: number; time: number; damage: number }
export type Slot = 'blade' | 'mail' | 'seal'
export type Item = {
  slot: Slot
  name: string
  rank: number
  power: number
  haste: number
  critical: number
  drain: number
}
export type Trait =
  | 'echo'
  | 'inferno'
  | 'pyre'
  | 'leech'
  | 'harvest'
  | 'ice'
  | 'lance'
  | 'shatter'
  | 'storm'
  | 'mirror'
  | 'haste'
  | 'thorns'
  | 'after'
  | 'vigor'
  | 'reaper'
export type Tree = {
  name: string
  color: 'fire' | 'blue' | 'violet'
  root: Trait
  paths: [[Trait, Trait], [Trait, Trait]]
}
export type Route = 'crypt' | 'spire'
export type Missile = Point & {
  target: number
  bend: Point
  origin: Point
  trail: Point[]
  time: number
  duration: number
  power: number
}
export type Field = Point & { type: 'pyre' | 'after'; left: number; radius: number }

export type Build = {
  gear: Record<Slot, Item>
  bag: Item[]
  traits: Trait[]
}
export type Stats = {
  hp: number
  damage: number
  armor: number
  speed: number
  critical: number
  drain: number
  blast: number
}
export type Hero = Point & {
  hp: number
  soul: number
  flasks: number
  face: number
  walk: number
  combo: number
  swing: number
  swingTime: number
  strike: number
  roll: number
  dash: Point
  origin: Point
  cooldown: number
  burst: number
  freeze: number
  drink: number
  invincible: number
  hit: number
  pending: boolean
}
export type Save = Build & {
  ranged: boolean
  routes: Route[]
  seed: number
  depth: number
  kills: number
  xp: number
  seconds: number
  loop: number
}
export type Pulse =
  | 'slash'
  | 'salvo'
  | 'spark'
  | 'hitstop'
  | 'ember'
  | 'frost'
  | 'impact'
  | 'crit'
  | 'wound'
  | 'roll'
  | 'heal'
  | 'death'
  | 'drop'
  | 'level'
  | 'parry'
  | 'rain'
  | 'seal'
  | 'ash'
export type Effect = Point & {
  type: Pulse
  text?: string
  angle?: number
  size?: number
  color?: string
}
export type Cinder = Point & { life: number; marks: number }
export type Loot = Point & { item: Item; time: number }
export type Battle = Save & {
  player: Hero
  foes: Foe[]
  bolts: Bolt[]
  ash: Cinder[]
  drops: Loot[]
  events: Effect[]
  omens: Warning[]
  missiles: Missile[]
  fields: Field[]
  shrines: Point[]
  scorch: number
  omenTime: number
  phase: 'ready' | 'fight' | 'clear' | 'choice' | 'route' | 'fallen' | 'victory'
  offers: Trait[]
  rng: () => number
  next: number
  stats: Stats
  slain: number
  spawn: number
  wave: number
}
export type Input = {
  move: Point
  target?: number
  attack: boolean
  burst: boolean
  frost: boolean
  dash: boolean
  heal: boolean
}
