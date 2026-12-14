import {
  count,
  dissolve,
  home,
  length,
  names,
  regionAt,
  sea,
  themes,
  threadLength,
  type Change,
  type Point,
  type Sea,
  type Island,
} from './world.ts'
import { circle, cut, fly, launch } from './flight.ts'
import { view } from './view.ts'
import { paint } from './map.ts'
import { Chimes } from './sound.ts'

const $ = (id: string) => document.getElementById(id)!
const panel = document.querySelector('dialog')!
const canvas = $('sea') as HTMLCanvasElement
const sound = new Chimes()
const keyParam = Number(new URL(location.href).searchParams.get('sea'))
const key = Number.isInteger(keyParam) && keyParam > 0 && keyParam < 1e8 ? keyParam : 125
const slot = 'woven-tides.1.' + key
const s = sea(key)
let f = launch(home)
let saved = true
function restore() {
  try {
    const raw = localStorage.getItem(slot)
    if (!raw) return
    const data = JSON.parse(raw) as Pick<Sea, 'found' | 'islands' | 'next'> & { pos: Point }
    if (!Number.isFinite(data.pos.x + data.pos.z) || !Array.isArray(data.islands)) return
    const taken = new Set(data.islands.flatMap((i) => i.seeds.map((p) => p.id)))
    Object.assign(s, { taken, islands: data.islands, found: data.found, next: data.next })
    f = launch(data.pos)
  } catch {
    saved = false
  }
}
restore()
function save() {
  try {
    localStorage.setItem(
      slot,
      JSON.stringify({ islands: s.islands, found: s.found, next: s.next, pos: f.pos }),
    )
    saved = true
  } catch {
    saved = false
  }
}
window.addEventListener('pagehide', save)
const renderer = view(canvas, s)
const keys = new Set<string>()
const pressed = (...codes: string[]) => codes.some((k) => keys.has(k))
let wide = false,
  active = !!s.islands.length,
  fast = false
let time = 0,
  prev = 0,
  lastMap = -1,
  lastSave = -1,
  lastMove = 0
let flash: Animation | undefined
function message(tag: string, heading: string, subtitle: string) {
  const box = $('announcement')
  box.children[0].textContent = tag
  box.children[1].textContent = heading
  box.children[2].textContent = subtitle
  flash?.cancel()
  flash = box.animate(
    [
      { opacity: 0, transform: 'translateY(10px)' },
      { opacity: 1, transform: 'translateY(0)', offset: 0.14 },
      { opacity: 1, offset: 0.77 },
      { opacity: 0, transform: 'translateY(-10px)' },
    ],
    { duration: 2900 },
  )
}
function updateUI() {
  $('total').textContent = count(s) + ' / 8'
  ;($('undoLast') as HTMLButtonElement).disabled = s.islands.length === 0
  $('wide').classList.toggle('active', wide)
  $('wide').setAttribute('aria-pressed', String(wide))
  lastMap = -1
}
function updateWorld() {
  renderer.invalidate()
  updateUI()
  save()
}
function onClose(change: Change | null) {
  if (!change) {
    message('EMPTY LOOP', '空の輪', '種を入れるか、島の岸と交差させよう')
    sound.tone(174)
    return
  }
  const { island, linked, changed, fresh } = change
  const p = themes[island.biome]
  const tag = fresh
    ? count(s) === 8
      ? 'ATLAS COMPLETE'
      : 'NEW ISLAND  •  ' + count(s) + ' / 8'
    : 'WOVEN TIDES'
  const text = linked > 1 ? linked + ' 島が共鳴　' + changed + ' 島が変化' : p.title
  message(tag, p.name, text)
  sound.sing(island.biome)
  updateWorld()
}
function unweave(island: Island) {
  const was = s.islands.filter((i) => i !== island && i.group === island.group)
  cut(f)
  const before = count(s)
  dissolve(s, island)
  const parts = new Set(was.map((i) => i.group)).size
  const caption = parts > 1 ? parts + ' つの群島に分かれた' : island.seeds.length + ' 個の種が海に戻った'
  message('UNWEAVE', '島をほどいた', caption + (count(s) > before ? '　図鑑を更新！' : ''))
  sound.tone(440)
  sound.tone(293, 0.17)
  updateWorld()
}
function undo() {
  const latest = s.islands.at(-1)
  if (latest) unweave(latest)
}
function trim() {
  cut(f)
  sound.tone(587)
  lastMap = -1
}
function lookout() {
  wide = !wide
  active = true
  updateUI()
}
function mission() {
  if (f.automatic) return '種のまわりを周回中…'
  if (f.trail.length > 6)
    return '自分の糸に戻ろう　｜　' + Math.ceil(f.distance) + ' / ' + threadLength + ' m'
  if (!s.islands.length) return '光る種をタップして、最初の島を織ろう'
  const joined = s.islands.some((a) => a.group !== a.id)
  if (!joined) return '近くの別の種を囲んで、岸を重ねよう'
  if (!(s.found & 128)) return '陽・葉・花の輪をつないで、虹鯨を呼ぼう'
  if (!(s.found & 1)) return '同じ色を二つずつつないで、すべて消そう'
  if (count(s) < 8) return '図鑑を開いて、まだ見ぬ色を探そう'
  const alive = new Set(s.islands.map((i) => i.biome)).size
  return alive === 8 ? '8種の島が共存する海' : '8種の島を同時に残そう　｜　' + alive + ' / 8'
}

function journal() {
  const items = $('entries')
  items.replaceChildren()
  const alive = new Set(s.islands.map((i) => i.biome))
  $('progress').textContent = '発見　' + count(s) + ' / 8　　共存　' + alive.size + ' / 8'
  for (const bit of [1, 2, 4, 3, 5, 6, 0, 7]) {
    const p = themes[bit],
      seen = s.found & (1 << bit)
    const item = document.createElement('div')
    const formula = document.createElement('small')
    formula.textContent =
      [1, 2, 4]
        .filter((i) => bit & i)
        .map((i) => names[i])
        .join(' ＋ ') || '同色 ＋ 同色'
    item.append(seen ? (alive.has(bit) ? '◆ ' : '') + p.name : '？ ？ ？', formula)
    if (seen) item.style.background = p.accent + '70'
    items.append(item)
  }
}
function chart() {
  const region = regionAt(s.key, f.pos)
  $('key').textContent =
    'SEA ' +
    s.key +
    '　' +
    region.name +
    (region.favourite ? '　' + names[region.favourite] + 'が豊富' : '')
  ;($('worldKey') as HTMLInputElement).value = String(s.key)
  paint($('chart') as HTMLCanvasElement, s, f, false)
  const dest = $('destinations')
  dest.replaceChildren()
  function pin(pos: Point, name: string, island?: Island) {
    const row = document.createElement('div')
    const btn = document.createElement('button')
    btn.textContent = name
    btn.onclick = () => {
      f = launch(pos)
      renderer.invalidate()
      close()
      active = true
      save()
    }
    row.append(btn)
    if (island) {
      const detail = document.createElement('span')
      detail.textContent = island.seeds.map((b) => names[b.bit]).join('・') || '橋'
      const undo = document.createElement('button')
      undo.textContent = 'ほどく'
      undo.setAttribute('aria-label', island.id + ' 番の島をほどく')
      undo.onclick = () => {
        f = launch(island.center)
        unweave(island)
        close()
      }
      row.append(detail, undo)
    }
    dest.append(row)
  }
  pin(home, '故郷へ')
  for (const a of s.islands.slice().reverse()) pin(a.center, a.id + ' ' + themes[a.biome].name, a)
  if (!saved) $('saveNote').textContent = 'このブラウザでは記録を保存できません。'
}
function open(section: string) {
  keys.clear()
  fast = false
  drag = null
  for (const id of ['intro', 'map', 'catalog']) $(id).hidden = id !== section
  panel.showModal()
  if (section === 'catalog') journal()
  if (section === 'map') chart()
  sound.tone(587)
}
function close() {
  panel.close()
  prev = performance.now()
  sound.tone(440)
}
$('worldForm').onsubmit = (e) => {
  e.preventDefault()
  save()
  const url = new URL(location.href)
  url.searchParams.set('sea', ($('worldKey') as HTMLInputElement).value)
  location.assign(url)
}
$('ok').onclick = $('close').onclick = close
$('help').onclick = () => open('intro')
$('journal').onclick = () => open('catalog')
$('radarButton').onclick = () => open('map')
$('audio').onclick = () => {
  sound.toggle()
  $('audio')
    .querySelector('use')!
    .setAttribute('href', sound.enabled ? '#sound-on' : '#sound-off')
  $('audio').setAttribute('aria-pressed', String(sound.enabled))
}
$('trim').onclick = trim
$('undoLast').onclick = undo
$('wide').onclick = lookout
$('fast').onpointerdown = (e) => {
  $('fast').setPointerCapture(e.pointerId)
  fast = true
}
$('fast').onlostpointercapture = () => (fast = false)

let drag: { id: number; x: number; y: number; drawing: boolean } | null = null
window.addEventListener('pointerdown', () => sound.open(), true)
canvas.onpointerdown = (e) => {
  if (drag || e.button !== 0) return
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY, drawing: false }
  canvas.setPointerCapture(e.pointerId)
}
function route(x: number, y: number) {
  const p = renderer.at(x, y)
  if (p && length(f.route.at(-1) ?? f.pos, p) > 0.38) f.route.push(p)
}
canvas.onpointermove = (e) => {
  if (!drag || drag.id !== e.pointerId) return
  if (!drag.drawing && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 5) {
    drag.drawing = true
    f.route = []
    f.automatic = false
    route(drag.x, drag.y)
  }
  if (drag.drawing) route(e.clientX, e.clientY)
}
canvas.onpointerup = (e) => {
  if (!drag || drag.id !== e.pointerId) return
  if (!drag.drawing) {
    const seed = renderer.pick(e.clientX, e.clientY)
    if (seed) {
      circle(f, seed)
      sound.tone(330 + seed.bit * 55)
    } else {
      f.automatic = false
      f.route = []
      route(e.clientX, e.clientY)
    }
  } else route(e.clientX, e.clientY)
  drag = null
  active = true
}
canvas.onpointercancel = () => (drag = null)
window.addEventListener('keydown', (e) => {
  if (panel.open || e.metaKey || e.ctrlKey || e.altKey) return
  sound.open()
  if (e.code === 'Space') e.preventDefault()
  if (e.repeat) return
  keys.add(e.code)
  switch (e.code) {
    case 'KeyX':
    case 'Escape':
      trim()
      break
    case 'KeyZ':
      undo()
      break
    case 'KeyV':
      lookout()
      break
    case 'KeyM':
      open('map')
      break
    case 'KeyB':
      open('catalog')
      break
    case 'KeyH':
      open('intro')
      break
  }
})
window.addEventListener('keyup', (e) => keys.delete(e.code))
window.addEventListener('blur', () => {
  keys.clear()
  drag = null
  fast = false
})
function frame(now: number) {
  requestAnimationFrame(frame)
  const dt = Math.min(0.08, (now - prev) * 0.001)
  prev = now
  if (panel.open) return
  time += dt
  const dir = {
    x: Number(pressed('ArrowRight', 'KeyD')) - Number(pressed('ArrowLeft', 'KeyA')),
    z: Number(pressed('ArrowDown', 'KeyS')) - Number(pressed('ArrowUp', 'KeyW')),
  }
  const boost = fast || pressed('Space')
  fly(f, s, dt, dir, boost, onClose)
  if (f.moving) {
    active = true
    lastMove = time
  }
  if (time - lastSave > 3 && lastMove > lastSave) {
    lastSave = time
    save()
  }
  renderer.draw(f, time, dt, !!drag, active, wide, boost)
  if (time - lastMap > 0.13) {
    lastMap = time
    paint($('radar') as HTMLCanvasElement, s, f, true)
    $('current').textContent = regionAt(s.key, f.pos).name
    $('position').textContent =
      Math.abs(Math.round(f.pos.x)) +
      (f.pos.x < 0 ? ' W' : ' E') +
      '　' +
      Math.abs(Math.round(f.pos.z)) +
      (f.pos.z > 0 ? ' S' : ' N')
    $('mission').textContent = mission()
  }
  sound.update(time, f.moving, s.islands.at(-1)?.biome ?? 0)
}
updateUI()
requestAnimationFrame(frame)
