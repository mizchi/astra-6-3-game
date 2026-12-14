import {
  ascend,
  blank,
  choose,
  countMarks,
  pickRoute,
  switchForm,
  enter,
  frostCost,
  tick,
  save,
} from './battle.ts'
import { acts, lords, dist, gate, arena, branch, itinerary, routes, aisle } from './dungeon.ts'
import { equip, fresh, inks, level, needed, rarity, slots, slotName } from './loot.ts'
import { trees, traits, branches } from './skills.ts'
import { render } from './render.ts'
import { Music } from './music.ts'
import type { Battle, Input, Item, Point, Route, Save } from './types.ts'

const $ = (id: string) => document.getElementById(id)!
const panel = document.querySelector('dialog')!
const canvas = $('world') as HTMLCanvasElement
const audio = new Music()
const slot = 'vow-of-cinders.save.1'
let checkpoint: Save | undefined
let stored = true
try {
  const raw = localStorage.getItem(slot)
  if (raw) checkpoint = JSON.parse(raw)
} catch {
  stored = false
}
let game: Battle | undefined
let view: ReturnType<typeof render> | undefined
let toast: Animation | undefined
let deadline = 0,
  elapsed = 0,
  freeze = 0
let hover: number | undefined, focus: number | undefined, destination: Point | undefined
let held = false,
  following = false,
  queued = false
let joystick: { x: number; y: number; id: number } | undefined
let vector = { x: 0, z: 0 }
const keys = new Set<string>()
const input: Input = { ...blank }
function clearActions() {
  input.burst = input.frost = input.heal = input.dash = false
}
function reset() {
  keys.clear()
  held = following = queued = false
  joystick = undefined
  vector = { x: 0, z: 0 }
  $('stick').hidden = true
  destination = undefined
  focus = undefined
  hover = undefined
  clearActions()
}
function text(id: string, value: string) {
  const el = $(id)
  if (el.textContent !== value) el.textContent = value
}
function title() {
  reset()
  game = undefined
  panel.close()
  $('home').hidden = false
  $('hud').hidden = true
  $('fresh').hidden = !checkpoint
  text('start', checkpoint ? '巡礼を続ける' : '巡礼を始める')
  text(
    'record',
    checkpoint
      ? '第 ' +
          (checkpoint.depth + 1) +
          ' 間　·　LV. ' +
          level(checkpoint.xp) +
          '　·　' +
          checkpoint.kills +
          ' 体討伐'
      : '',
  )
  text('sound', audio.enabled ? '音響　入' : '音響　切')
}
function remember(b: Battle) {
  checkpoint = save(b)
  try {
    localStorage.setItem(slot, JSON.stringify(checkpoint))
    stored = true
  } catch {
    stored = false
  }
}
function announce(sub: string, name: string) {
  const el = $('banner')
  el.children[0].textContent = sub
  el.children[1].textContent = name
  toast?.cancel()
  toast = el.animate(
    [{ opacity: 0 }, { opacity: 1, offset: 0.14 }, { opacity: 1, offset: 0.65 }, { opacity: 0 }],
    { duration: 1800 },
  )
}
function room(b: Battle) {
  reset()
  remember(b)
  syncForm(b)
  const act = Math.floor(b.depth / 3)
  announce(
    'ACT  ' + ['I', 'II', 'III'][act] + '    ✦    ' + ((b.depth % 3) + 1) + '/3',
    b.depth % 3 === 2 ? lords[act] : areaName(b),
  )
}
function areaName(b: Battle) {
  const path = branch(b)
  const act = Math.floor(b.depth / 3)
  return path ? routes[path].names[act] : acts[act]
}
function syncForm(b: Battle) {
  const ranged = b.ranged
  $('form').hidden = !b.traits.includes('lance')
  $('form').innerHTML = '<svg><use href="#' + (ranged ? 'strike' : 'salvo') + '"/></svg>'
  $('form').setAttribute('aria-label', ranged ? '近接に切り替え' : '遠隔に切り替え')
  const a = $('attack')
  a.className = ranged ? 'blue' : 'amber'
  a.querySelector('use')!.setAttribute('href', ranged ? '#salvo' : '#strike')
  const name = ranged ? '流星' : '連斬'
  a.setAttribute('aria-label', name)
  a.querySelector('span')!.textContent = name
}
function toggleForm() {
  if (!game || !game.traits.includes('lance')) return
  switchForm(game)
  syncForm(game)
  announce('STANCE', game.ranged ? '流星群' : '連斬')
}
function start(b: Battle) {
  audio.open()
  panel.close()
  view ??= render(canvas, $('fx') as HTMLCanvasElement)
  game = b
  $('home').hidden = true
  $('hud').hidden = false
  room(b)
}
type Button = [string, () => void]
function modal(eyebrow: string, name: string, buttons: Button[]) {
  reset()
  toast?.cancel()
  text('eyebrow', eyebrow)
  panel.querySelector('h2')!.textContent = name
  $('content').replaceChildren()
  $('buttons').replaceChildren()
  for (const [i, [label, click]] of buttons.entries()) {
    const btn = document.createElement('button')
    btn.textContent = label
    btn.onclick = click
    if (!i) btn.className = 'primary'
    $('buttons').append(btn)
  }
  if (!panel.open) panel.showModal()
  panel.scrollTop = 0
}
function close() {
  panel.close()
  reset()
}
function guide() {
  modal('FIELD GUIDE', '巡礼の手引き', [[game ? '戻る' : '閉じる', game ? pause : close]])
  $('content').innerHTML = `<div class="guide">
 <b>移動</b><span>WASD・矢印・地面をクリック。タッチでは画面をドラッグ。</span>
 <b>連斬　J</b><span>敵をクリックして追撃。J 長押しで近い敵に連続攻撃。三撃目で周囲を薙ぎ払う。</span>
 <b>灰葬　K</b><span>右クリックでも発動。敵に刻んだ印 ♦ と、倒した後に6秒残る残り火を一斉に起爆。近くの爆発は重なる。</span>
 <b>霜環　E</b><span>周囲の敵を凍らせて印を刻む。霊力は斬撃で回復。</span>
 <b>回避　Space</b><span>移動方向に転がる。赤い円が満ちる瞬間に回避すると、攻撃した敵に印を三つ刻む。</span>
 <b>聖杯　Q</b><span>生命を47%回復。14体倒すか次の間に進むと補充。</span>
 <b>加護　T</b><span>各間の戦闘後に一つ習得。奥義は各系統で一つまで。流星群を習得すると R か右上の切替ボタンで近接と遠隔を選べる。</span>
 <b>巡礼図　M</b><span>ミニマップを押して道を確認。各章の分岐で次の間とボス戦の有利な条件が決まる。</span>
 <b>装備　I</b><span>拾った装備は性能の総合値で自動装着。控えの装備は上位15個まで所持。</span></div>
 <p class="note">各部屋の入口で自動保存。Esc で一時停止。</p>`
}
function pause() {
  const b = game
  if (!b || b.phase === 'route' || b.phase === 'choice' || b.phase === 'fallen' || b.phase === 'victory')
    return
  modal('PILGRIMAGE', '一時停止', [
    ['戦いに戻る', close],
    ['遊び方', guide],
    ['装備', pack],
    ['スキルツリー', tree],
    ['巡礼図', atlas],
    [
      audio.enabled ? '音を切る' : '音を入れる',
      () => {
        audio.toggle()
        pause()
      },
    ],
    ['表紙に戻る', title],
  ])
  $('content').textContent = stored
    ? '第 ' + (b.depth + 1) + ' 間の入口で保存済み。表紙から再開できます。'
    : 'この環境ではブラウザに保存できません。'
}
function itemRow(item: Item, bag = false) {
  const stats = [
    ['攻撃 +', '生命 +', '灰葬 +'][slots.indexOf(item.slot)] +
      (item.slot === 'mail'
        ? item.power * 3
        : item.slot === 'blade'
          ? item.power
          : (item.power * 3.5).toFixed(1) + '%'),
  ]
  if (item.critical) stats.push('会心 +' + item.critical + '%')
  if (item.haste) stats.push('攻速 +' + item.haste + '%')
  if (item.drain) stats.push('撃破回復 +' + item.drain)
  const el = document.createElement(bag ? 'button' : 'div')
  el.className = 'item'
  el.style.color = inks[item.rank]
  el.textContent = slotName[item.slot] + '　' + item.name + ' 〔' + rarity[item.rank] + '〕'
  const label = document.createElement('span')
  label.textContent = bag ? '装備する' : '装備中'
  const sub = document.createElement('small')
  sub.textContent = stats.join('　')
  el.prepend(label)
  el.append(sub)
  return el
}
function pack() {
  const b = game
  if (!b) return
  modal('RELIQUARY   ·   LV. ' + level(b.xp), '装備と加護', [['戦いに戻る', close]])
  const c = $('content')
  const st = b.stats
  c.innerHTML =
    '<p>攻撃 ' +
    st.damage +
    '　生命 ' +
    st.hp +
    '　軽減 ' +
    Math.round(st.armor * 100) +
    '%　会心 ' +
    Math.round(st.critical * 100) +
    '%</p>'
  for (const s of slots) c.append(itemRow(b.gear[s]))
  const blessings = document.createElement('p')
  blessings.textContent = b.traits.map((t) => traits[t][0]).join(' ・ ') || '敵を一掃すると加護を選べる'
  c.append(blessings)
  const bag = document.createElement('div')
  bag.id = 'packList'
  if (!b.bag.length) bag.textContent = '控えの装備はありません'
  b.bag.forEach((item, i) => {
    const row = itemRow(item, true)
    row.onclick = () => {
      equip(b, i)
      pack()
    }
    bag.append(row)
  })
  c.append(bag)
}
function tree() {
  const b = game
  if (!b) return
  const choosing = b.phase === 'choice'
  modal('BLESSINGS    ✦    ' + b.traits.length + ' / 8', 'スキルツリー', [
    [choosing ? '加護を選ぶ画面へ' : '戦いに戻る', choosing ? () => reward(b) : close],
    ['巡礼図', atlas],
  ])
  const c = $('content')
  c.innerHTML =
    '<div class="grove"></div><div class="detail" aria-live="polite"></div><p class="note">各系統の奥義は一つまで。別の系統も同時に習得できます。</p>'
  const grove = c.querySelector('.grove')!
  const detail = c.querySelector('.detail')!
  const nodes = branches(b.traits)
  for (const family of trees) {
    const el = document.createElement('section')
    el.className = 'tree ' + family.color
    el.innerHTML = '<h3>' + family.name + '</h3>'
    for (const n of nodes.filter((node) => node.tree === family)) {
      const btn = document.createElement('button')
      const [name, desc, icon] = traits[n.key]
      const state =
        n.state === 'learned'
          ? '習得済み'
          : n.state === 'open'
            ? '習得可能'
            : n.state === 'sealed'
              ? '封印中'
              : traits[n.parent!][0] + ' が必要'
      btn.className = 'node ' + n.state
      btn.innerHTML = '<svg><use href="#' + icon + '"/></svg>' + name
      btn.setAttribute('aria-label', name + ' ' + state)
      btn.onclick = () => {
        grove.querySelector('.selected')?.classList.remove('selected')
        btn.classList.add('selected')
        detail.innerHTML = '<b>' + (n.rival ? '奥義　' : '') + name + '</b>　' + state + '<br>' + desc
      }
      el.append(btn)
    }
    grove.append(el)
  }
  ;(grove.querySelector<HTMLButtonElement>('.node.open') ??
    grove.querySelector<HTMLButtonElement>('.node'))!.click()
}
function atlas() {
  const b = game
  if (!b) return
  const choosing = b.phase === 'route'
  const act = Math.floor(b.depth / 3)
  modal(
    choosing ? 'ACT  ' + ['I', 'II', 'III'][act] + '   ✦   ' + acts[act] : 'PILGRIMAGE',
    choosing ? '次の道を選ぶ' : '巡礼図',
    choosing
      ? []
      : [
          [
            b.phase === 'choice' ? '加護を選ぶ画面へ' : '戦いに戻る',
            b.phase === 'choice' ? () => reward(b) : close,
          ],
          ['スキルツリー', tree],
        ],
  )
  const c = $('content')
  if (choosing) {
    c.innerHTML = '<p>北の門の先で、' + lords[act] + 'の力を一つ封じる。</p><div class="fork"></div>'
    for (const id of ['crypt', 'spire'] as Route[]) {
      const r = routes[id]
      const el = document.createElement('button')
      el.className = 'choice ' + (id === 'crypt' ? 'fire' : 'blue')
      el.innerHTML =
        '<svg><use href="#' +
        (id === 'crypt' ? 'strike' : 'crest') +
        '"/></svg><strong>' +
        r.names[act] +
        '</strong>' +
        r.encounter +
        '<small>対ボス　' +
        r.boon +
        '</small>'
      el.onclick = () => {
        pickRoute(b, id)
        close()
        announce('北の門へ', r.names[act])
      }
      c.querySelector('.fork')!.append(el)
    }
    return
  }
  c.innerHTML = acts
    .map((name, i) => {
      const path = b.routes[i]
      const route = (id: Route) =>
        '<span class="' +
        (id === path ? 'chosen' : path ? 'skipped' : '') +
        '">' +
        routes[id].names[i] +
        '</span>'
      return (
        '<div class="stage ' +
        (act === i ? 'current' : '') +
        '"><b>' +
        ['Ⅰ', 'Ⅱ', 'Ⅲ'][i] +
        '　' +
        name +
        '</b>　' +
        (act === i ? '現在地 ' + ((b.depth % 3) + 1) + '/3' : i < act ? '踏破' : '未到達') +
        '<div>↙　' +
        route('crypt') +
        '　／　' +
        route('spire') +
        '　↘</div>' +
        lords[i] +
        (path ? '　·　' + routes[path].boon : '') +
        '</div>'
      )
    })
    .join('')
}
function reward(b: Battle) {
  modal('CHAMBER  ' + (b.depth + 1) + '    ✦    CLEARED', '加護を一つ選ぶ', [
    ['スキルツリーを見る', tree],
  ])
  const c = $('content')
  const box = document.createElement('div')
  box.className = 'choices'
  const nodes = branches(b.traits)
  for (const key of b.offers) {
    const [name, desc, icon] = traits[key]
    const n = nodes.find((v) => v.key === key)!
    const el = document.createElement('button')
    el.className = 'choice ' + n.tree.color
    el.innerHTML =
      '<svg><use href="#' +
      icon +
      '"/></svg><small>' +
      n.tree.name +
      (n.rival ? '　奥義' : '') +
      '</small><strong>' +
      name +
      '</strong>' +
      desc +
      (n.rival ? '<small>封印　' + traits[n.rival][0] + '</small>' : '')
    el.onclick = () => {
      choose(b, key)
      syncForm(b)
      if (b.phase === 'route') return atlas()
      close()
      announce('BLESSING   ' + b.traits.length, name)
    }
    box.append(el)
  }
  c.append(box)
  const hint = document.createElement('p')
  hint.className = 'note'
  const loot = slots
    .filter((s) => b.gear[s].name !== checkpoint?.gear[s].name)
    .map((s) => b.gear[s].name)
  hint.textContent = loot.length
    ? '新たに装備　' + loot.join(' ・ ')
    : '北の門を抜けると生命と聖杯が回復する。'
  c.append(hint)
}
function end(b: Battle) {
  const won = b.phase === 'victory'
  if (won) remember(ascend(b))
  modal(won ? 'VOW FULFILLED' : 'ASHES TO ASHES', won ? '灰燼に夜明けを' : '灰に還った', [
    [won ? '次の巡礼へ' : 'この間に再挑戦', () => start(enter(checkpoint!))],
    ['表紙に戻る', title],
  ])
  $('content').innerHTML =
    '<p>第 ' +
    (b.depth + 1) +
    ' 間　·　LV. ' +
    level(b.xp) +
    '　·　' +
    b.kills +
    ' 体討伐　·　' +
    Math.floor(b.seconds) +
    ' 秒</p><p>' +
    (won
      ? '三つの冠は砕けた。装備とレベルを引き継いで、強敵の待つ次の巡礼へ。'
      : '赤い攻撃範囲から回避し、敵が密集したら灰葬を放とう。') +
    '</p>'
}
$('start').onclick = () => start(enter(checkpoint ?? fresh(Math.floor(Math.random() * 1e7))))
$('fresh').onclick = () => {
  modal('NEW PILGRIMAGE', '新たな巡礼', [
    ['最初から始める', () => start(enter(fresh(Math.floor(Math.random() * 1e7))))],
    ['戻る', close],
  ])
  $('content').textContent = '今の進行を上書きします。'
}
$('guide').onclick = guide
$('sound').onclick = () => {
  audio.toggle()
  title()
}
$('pauseBtn').onclick = pause
$('pack').onclick = pack
$('tree').onclick = tree
$('form').onclick = toggleForm
$('atlas').onclick = atlas
panel.oncancel = (e) => {
  e.preventDefault()
  if (game?.phase === 'choice') return reward(game)
  if (game && ['route', 'fallen', 'victory'].includes(game.phase)) return
  close()
}

function ability(id: string, act: keyof Pick<Input, 'dash' | 'heal' | 'burst' | 'frost'>) {
  $(id).onpointerdown = (e) => {
    e.preventDefault()
    input[act] = true
  }
}
ability('drink', 'heal')
ability('ignite', 'burst')
ability('frostBtn', 'frost')
ability('evade', 'dash')
function queueStrike() {
  destination = undefined
  if (game?.phase === 'clear') {
    const g = gate(game.depth)
    destination = { x: 0, z: g.z - 4.6 }
  } else queued = true
}
$('attack').onpointerdown = (e) => {
  queueStrike()
  held = true
  $('attack').setPointerCapture(e.pointerId)
}
$('attack').onlostpointercapture = () => (held = false)
function aim(e: PointerEvent) {
  if (game && view) hover = view.pick(game, e.clientX, e.clientY)?.id
}
function aimGround(e: PointerEvent) {
  const q = view!.ground(e.clientX, e.clientY)
  if (game?.phase === 'clear') {
    const g = gate(game.depth)
    if (Math.abs(q.x) < 2.7 && q.z < g.z + 1.4) return { x: 0, z: g.z - 4.6 }
  }
  return q
}
canvas.oncontextmenu = (e) => e.preventDefault()
canvas.onpointerdown = (e) => {
  if (!game || !view || panel.open) return
  audio.open()
  if (e.button === 2) {
    input.burst = true
    return
  }
  if (e.button !== 0 || joystick) return
  queued = false
  canvas.setPointerCapture(e.pointerId)
  aim(e)
  if (e.pointerType === 'touch') {
    joystick = { x: e.clientX, y: e.clientY, id: e.pointerId }
    $('stick').style.left = e.clientX + 'px'
    $('stick').style.top = e.clientY + 'px'
    destination = undefined
    focus = undefined
  } else {
    held = !!hover
    following = !held
    focus = hover
    destination = following ? aimGround(e) : undefined
  }
}
canvas.onpointermove = (e) => {
  if (!view || !game) return
  if (joystick?.id === e.pointerId) {
    const x = e.clientX - joystick.x,
      y = e.clientY - joystick.y
    const d = Math.hypot(x, y)
    if (d > 6) $('stick').hidden = false
    vector = d > 6 ? { x: x / d, z: y / d } : { x: 0, z: 0 }
    $('stick').firstElementChild!.setAttribute(
      'style',
      'translate:' + vector.x * 32 + 'px ' + vector.z * 32 + 'px',
    )
  } else {
    aim(e)
    if (following) destination = aimGround(e)
  }
}
canvas.onpointerup = (e) => {
  if (e.button !== 0 || !view) return
  if (joystick?.id === e.pointerId && $('stick').hidden) {
    focus = hover
    destination = focus ? undefined : aimGround(e)
  }
}
canvas.onlostpointercapture = (e) => {
  if (joystick?.id === e.pointerId) {
    joystick = undefined
    $('stick').hidden = true
    vector = { x: 0, z: 0 }
  }
  held = following = false
}
window.addEventListener('keydown', (e) => {
  if (e.altKey || e.metaKey || e.ctrlKey || panel.open || e.repeat) return
  if (!game) {
    if (e.code === 'Enter') {
      e.preventDefault()
      $('start').click()
    }
    return
  }
  audio.open()
  if (e.code === 'Space') e.preventDefault()
  keys.add(e.code)
  if (e.code === 'Escape' || e.code === 'KeyP') pause()
  if (e.code === 'KeyR') toggleForm()
  if (e.code === 'KeyT') tree()
  if (e.code === 'KeyM') atlas()
  if (e.code === 'KeyI') pack()
  if (e.code === 'KeyJ') queueStrike()
  if (e.code === 'KeyE') input.frost = true
  if (e.code === 'KeyK') input.burst = true
  if (e.code === 'KeyQ') input.heal = true
  if (e.code === 'Space') input.dash = true
})
window.addEventListener('keyup', (e) => keys.delete(e.code))
window.addEventListener('blur', () => {
  if (!panel.open) pause()
})
function controls(b: Battle) {
  const key = (a: string, b: string) => Number(keys.has(a) || keys.has(b))
  const x = key('KeyD', 'ArrowRight') - key('KeyA', 'ArrowLeft') + vector.x,
    z = key('KeyS', 'ArrowDown') - key('KeyW', 'ArrowUp') + vector.z
  if (x || z) {
    destination = undefined
    focus = undefined
    queued = false
  }
  if (focus && !b.foes.some((f) => f.id === focus)) focus = undefined
  if (destination && dist(destination, b.player) < 0.18) destination = undefined
  if (
    destination &&
    b.phase === 'clear' &&
    destination.z < gate(b.depth).z &&
    Math.abs(b.player.x) > 2
  ) {
    input.move = { x: -b.player.x, z: 0 }
    input.attack = false
    return
  }
  input.move = destination ? { x: destination.x - b.player.x, z: destination.z - b.player.z } : { x, z }
  input.target = focus
  input.attack = queued || !!focus || held || keys.has('KeyJ')
}
const radar = ($('radar') as HTMLCanvasElement).getContext('2d')!
function map(b: Battle) {
  const c = b.player
  radar.clearRect(0, 0, 288, 288)
  radar.save()
  radar.translate(144, 144)
  radar.beginPath()
  radar.arc(0, 0, 130, 0, Math.PI * 2)
  radar.fillStyle = '#0c0b0bae'
  radar.fill()
  radar.clip()
  radar.strokeStyle = '#b69158'
  radar.lineWidth = 4
  radar.stroke()
  const r = gate(b.depth)
  radar.translate(-c.x * 9, -c.z * 9)
  radar.strokeStyle = '#c2ad8678'
  radar.lineWidth = 2
  const centre = arena(b)
  radar.beginPath()
  for (const [x, z] of [
    [-6, -9],
    [6, -9],
    [9, -6],
    [9, 6],
    [6, 9],
    [-6, 9],
    [-9, 6],
    [-9, -6],
  ])
    radar.lineTo(((centre.narrow ? Math.sign(x) * aisle : x) + centre.x) * 9, (z + centre.z) * 9)
  radar.closePath()
  radar.stroke()
  if (b.phase === 'clear') {
    radar.fillStyle = '#efc161'
    radar.fillRect(-10, r.z * 9, 20, 8)
  }
  radar.fillStyle = '#7aedff'
  for (const q of b.shrines) radar.fillRect(q.x * 9 - 4, q.z * 9 - 4, 8, 8)
  for (const f of b.foes) {
    radar.fillStyle = f.kind === 'lord' || f.elite ? '#ffbd49' : '#e9543a'
    radar.beginPath()
    radar.arc(f.x * 9, f.z * 9, f.size * 5, 0, Math.PI * 2)
    radar.fill()
  }
  radar.translate(c.x * 9, c.z * 9)
  radar.rotate(c.face)
  radar.fillStyle = '#ffebc6'
  radar.beginPath()
  radar.moveTo(0, -14)
  radar.lineTo(-9, 9)
  radar.lineTo(0, 5)
  radar.lineTo(9, 9)
  radar.fill()
  radar.restore()
}
function orb(key: string, val: number, max: number) {
  const root = document.querySelector('.orb.' + key)!
  ;(root.children[0] as HTMLElement).style.height = (val / max) * 100 + '%'
  root.children[2].textContent = Math.ceil(val) + ' / ' + max
}
function cooldown(id: string, t: number, locked = false) {
  $(id).querySelector('em')!.textContent = t > 0 ? t.toFixed(1) : locked ? '—' : ''
}
function hud(b: Battle) {
  const p = b.player,
    act = Math.floor(b.depth / 3),
    lv = level(b.xp)
  text(
    'chapter',
    'ACT ' + ['I', 'II', 'III'][act] + '   ✦   LV. ' + lv + (b.loop ? '   +' + b.loop : ''),
  )
  text('area', areaName(b))
  text(
    'objective',
    '第 ' +
      ((b.depth % 3) + 1) +
      ' 間　·　' +
      (b.phase === 'clear'
        ? '北の門へ'
        : b.spawn > 0 && b.foes.length === 0
          ? '増援接近'
          : '残り ' + b.foes.length + ' 体'),
  )
  orb('hp', p.hp, b.stats.hp)
  orb('soul', p.soul, 100)
  const marks = countMarks(b)
  $('ignite').classList.toggle('ready', !!marks && !p.burst)
  $('ignite').querySelector('i')!.textContent = '♦' + marks
  $('drink').querySelector('i')!.textContent = String(p.flasks)
  cooldown('evade', p.cooldown)
  cooldown('frostBtn', p.freeze, p.soul < frostCost(b))
  cooldown('ignite', p.burst, !marks)
  cooldown('drink', p.drink, !p.flasks)
  $('xp').querySelector('i')!.style.width =
    (100 * (b.xp - needed(lv - 1))) / (needed(lv) - needed(lv - 1)) + '%'
  const lord = b.foes.find((f) => f.kind === 'lord')
  $('boss').hidden = !lord
  if (lord) {
    $('boss').firstElementChild!.textContent = lords[act] + (lord.enraged ? '　✦ 狂乱' : '')
    $('boss').querySelector('i')!.style.width = (100 * lord.hp) / lord.max + '%'
  }
  const path = itinerary(b)
  const action = b.ranged ? '流星' : '連斬'
  const touch = matchMedia('(pointer:coarse)').matches
  text(
    'hint',
    b.phase === 'ready'
      ? path && b.depth % 3 === 2
        ? '封印　✦　' + routes[path].boon
        : b.ranged
          ? touch
            ? '流星を長押し　／　右上の剣で近接に切替'
            : 'J 長押し  追尾弾　／　R  近接に切替'
          : touch
            ? 'ドラッグで移動　連斬を長押しで攻撃'
            : 'WASD  移動　／　J 長押し  追撃　／　Space  回避'
      : b.phase === 'clear'
        ? touch
          ? action + 'を長押しして北の門へ'
          : 'J 長押しで北の門へ'
        : b.depth === 0 && marks > 1 && !p.burst
          ? touch
            ? '灰葬で印をまとめて起爆'
            : 'K・右クリックで印をまとめて起爆'
          : b.depth === 0 && !p.freeze && p.soul >= 45 && p.hp < b.stats.hp * 0.8
            ? '霜環で周囲を凍結　／　聖杯で回復'
            : '',
  )
  map(b)
}
let prev = 0,
  buffer = 0
function frame(now: number) {
  requestAnimationFrame(frame)
  const dt = Math.min((now - prev) * 0.001, 0.085)
  prev = now
  if (!game || !view || panel.open) return
  const b = game
  const depth = b.depth
  controls(b)
  elapsed += dt
  // Keep sampling inputs and showing hit sparks while the combat clock is stopped.
  const heldTime = Math.min(freeze, dt)
  freeze -= heldTime
  buffer += dt - heldTime
  while (buffer >= 1 / 60) {
    const first = b.events.length
    tick(b, input, 1 / 60)
    for (let i = first; i < b.events.length; i++) {
      const event = b.events[i]
      if (event.type === 'hitstop') freeze = event.size!
    }
    if (b.player.pending) queued = false
    clearActions()
    buffer -= 1 / 60
    if (freeze > 0) {
      buffer = 0
      break
    }
    if (b.depth !== depth) {
      room(b)
      buffer = 0
      break
    }
  }
  for (const e of b.events) {
    view.push(e)
    audio.sound(e)
  }
  b.events.length = 0
  audio.tick()
  view.draw(b, dt, hover, destination)
  if (elapsed > deadline || b.phase !== 'fight') {
    deadline = elapsed + 0.07
    hud(b)
  }
  if (b.phase === 'choice') reward(b)
  if (b.phase === 'fallen' || b.phase === 'victory') end(b)
}
title()
requestAnimationFrame(frame)
