import { branch } from './dungeon.ts'
import type { Battle, Item, Save, Slot, Stats } from './types.ts'
export const slots: Slot[] = ['blade', 'mail', 'seal']
export const slotName = { blade: '聖剣', mail: '鎧', seal: '指輪' }
export const rarity = ['鉄', '魔法', '希少', '伝説']
export const inks = ['#c8c3b6', '#92c8ff', '#ffcf68', '#ff8542']
const starter = (slot: Slot, name: string): Item => ({
  slot,
  name,
  rank: 0,
  power: 0,
  critical: 0,
  haste: 0,
  drain: 0,
})
export function fresh(seed: number): Save {
  return {
    seed,
    depth: 0,
    kills: 0,
    xp: 0,
    seconds: 0,
    loop: 0,
    traits: [],
    routes: [],
    ranged: false,
    bag: [],
    gear: {
      blade: starter('blade', '巡礼者の剣'),
      mail: starter('mail', '煤けた胸甲'),
      seal: starter('seal', '鉛の誓印'),
    },
  }
}
export const level = (xp: number) => Math.floor(Math.sqrt(xp / 25)) + 1
export const needed = (lv: number) => lv * lv * 25
export function stats(b: Save): Stats {
  let speed = b.traits.includes('haste') ? 1.25 : 1,
    critical = 0.08,
    drain = 0
  for (const item of Object.values(b.gear)) {
    speed += item.haste / 100
    critical += item.critical / 100
    drain += item.drain
  }
  const lv = level(b.xp)
  return {
    hp: 116 + lv * 8 + b.gear.mail.power * 3 + (b.traits.includes('vigor') ? 45 : 0),
    armor: Math.min(0.52, b.gear.mail.power * 0.006 + (b.traits.includes('vigor') ? 0.1 : 0)),
    damage: 19 + lv * 2 + b.gear.blade.power,
    critical: Math.min(0.82, critical),
    speed,
    drain,
    blast: 1 + b.gear.seal.power * 0.035 + (b.traits.includes('inferno') ? 0.45 : 0),
  }
}
const quality = (i: Item) => i.power + i.critical * 0.52 + i.haste * 0.6 + i.drain * 2
export function rollItem(b: Battle, boss: boolean, elite: boolean): Item {
  const rand = b.rng,
    r = rand(),
    rank = boss || r < 0.045 ? 3 : elite || r < 0.35 ? 2 : 1
  const path = elite && branch(b)
  const slot = path ? (path === 'spire' ? 'seal' : 'blade') : slots[Math.floor(rand() * 3)]
  const tier = b.depth + 1 + b.loop * 9
  const item: Item = {
    slot,
    name: '',
    rank,
    power: rank * 2 + Math.floor(tier * (0.75 + rand() * 0.95)),
    critical: 0,
    drain: 0,
    haste: 0,
  }
  const tags: (keyof Pick<Item, 'critical' | 'haste' | 'drain'>)[] = ['critical', 'haste', 'drain']
  const prefix = { critical: '断罪', haste: '旋風', drain: '渇血' }
  for (let n = 1; n <= rank; n++) {
    const k = tags.splice(Math.floor(rand() * tags.length), 1)[0]
    item[k] = k === 'drain' ? 1 + Math.floor(rand() * rank) : 3 + Math.floor(rand() * (rank * 3 + 1))
    if (n === 1) item.name = prefix[k] + 'の' + { blade: '長剣', mail: '鱗甲', seal: '印章' }[slot]
  }
  if (rank === 3) item.name = { blade: '暁を断つ者', mail: '墜星の聖衣', seal: '亡国の太陽' }[slot]
  return item
}
export function refresh(b: Battle) {
  const old = b.stats.hp
  b.stats = stats(b)
  b.player.hp = Math.max(1, Math.min(b.stats.hp, b.player.hp + b.stats.hp - old))
}
export function equip(b: Battle, index: number) {
  const item = b.bag[index]
  if (!item) return
  b.bag[index] = b.gear[item.slot]
  b.gear[item.slot] = item
  refresh(b)
}
export function collect(b: Battle, item: Item) {
  const worn = b.gear[item.slot]
  const auto = quality(item) > quality(worn)
  if (auto) {
    b.gear[item.slot] = item
    refresh(b)
  }
  const spare = auto ? worn : item
  if (spare.rank) {
    b.bag.push(spare)
    b.bag.sort((a, b) => quality(b) - quality(a))
    b.bag.length = Math.min(15, b.bag.length)
  }
  b.events.push({
    ...{ x: b.player.x, z: b.player.z },
    type: 'drop',
    text: (auto ? '装備  ' : '入手  ') + item.name,
    color: inks[item.rank],
  })
}
