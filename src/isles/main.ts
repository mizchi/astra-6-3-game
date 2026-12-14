import {
  count,
  dissolve,
  home,
  length,
  names,
  regionAt,
  resonate,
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
import {
  advance,
  begin,
  bestCourse,
  courses,
  duration,
  practice,
  type Course,
  type RecordFlight,
  type Run,
} from './stars.ts'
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
let best: RecordFlight | undefined
let night: boolean | undefined
let run: Run | undefined
let plans: ReturnType<typeof courses>
let nearby: Course | undefined
function restore() {
  try {
    const raw = localStorage.getItem(slot)
    if (!raw) return
    const data = JSON.parse(raw) as Pick<Sea, 'found' | 'islands' | 'next'> & {
      pos: Point
      best?: RecordFlight
      night?: boolean
    }
    if (!Number.isFinite(data.pos.x + data.pos.z) || !Array.isArray(data.islands)) return
    const taken = new Set(data.islands.flatMap((i) => i.seeds.map((p) => p.id)))
    Object.assign(s, { taken, islands: data.islands, found: data.found, next: data.next })
    resonate(s)
    f = launch(data.pos)
    best = data.best
    night = data.night
  } catch {
    saved = false
  }
}
restore()
function save() {
  try {
    localStorage.setItem(
      slot,
      JSON.stringify({ islands: s.islands, found: s.found, next: s.next, pos: f.pos, best, night }),
    )
    saved = true
  } catch {
    saved = false
  }
}
window.addEventListener('pagehide', save)
const renderer = view(canvas, s)
plans = courses(s)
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
  plans = courses(s)
  nearby = bestCourse(plans, f.pos)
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
function play(course: Course) {
  if (panel.open) close()
  keys.clear()
  fast = false
  drag = null
  flash?.cancel()
  run = begin(course)
  $('next').hidden = true
  renderer.changeWorld(run.sea, run)
  $('race').hidden = $('controls').hidden = false
  $('results').hidden = $('launch').hidden = true
  $('radarButton').setAttribute('disabled', '')
  document.body.classList.add('sailing')
  document.body.classList.remove('finished')
  sound.tone(440)
  sound.tone(880, 0.13)
  lastMap = -1
}
function leave() {
  if (!run) return
  run = undefined
  keys.clear()
  fast = false
  drag = null
  renderer.changeWorld(s)
  const url = new URL(location.href)
  if (url.protocol !== 'file:' && url.searchParams.has('stars')) {
    url.searchParams.delete('stars')
    history.replaceState(null, '', url)
  }
  $('race').hidden = $('results').hidden = $('controls').hidden = true
  $('radarButton').removeAttribute('disabled')
  document.body.classList.remove('sailing', 'finished')
  sound.tone(440)
  updateUI()
}
const resultText = (record: RecordFlight) => record.score + ' 星　' + record.elapsed.toFixed(2) + ' 秒'
function finish(r: Run) {
  const perfect = r.score === r.stars.length
  const record =
    r.score > 0 &&
    (!best || r.score > best.score || (r.score === best.score && r.elapsed < best.elapsed))
  if (record) {
    best = { score: r.score, elapsed: r.elapsed }
  }
  const unlocked = perfect && night === undefined
  if (unlocked) night = true
  if (record || unlocked) save()
  const card = $('results')
  card.children[0].textContent = perfect ? 'ALL STARS' : 'TIME UP'
  card.children[1].textContent = perfect ? '星を渡りきった！' : r.score + ' / ' + r.stars.length + ' 星'
  card.children[2].textContent = (record ? '海の新記録　' : '') + resultText(r)
  if (unlocked) card.children[2].textContent += '　夜航を解放'
  $('next').hidden = !perfect || r.course.source === s || r.score >= 9
  card.hidden = false
  document.body.classList.add('finished')
  if (perfect) sound.sing(7)
  else sound.tone(293)
}
function updateRace(r: Run, dt: number, dir: Point, boost: boolean) {
  const before = r.score
  advance(r, dt, dir, boost)
  if (r.score > before) sound.tone([523, 659, 784, 880, 1046, 1318][(r.score - 1) % 6])
  const left = duration - r.elapsed
  $('caught').textContent = r.score + ' / ' + r.stars.length
  $('seconds').textContent = left.toFixed(1)
  $('meter').firstElementChild!.setAttribute('style', 'transform:scaleX(' + left / duration + ')')
  $('race').classList.toggle('low', left < 3)
  $('race').classList.toggle('frozen', r.flight.lifted)
  if (r.finished) finish(r)
}
$('launch').onclick = () => {
  if (nearby) play(nearby)
}
$('three').onclick = () => play(practice(3))
$('six').onclick = () => play(practice(6))
$('nine').onclick = () => play(practice(9))
$('next').onclick = () => {
  if (run) play(practice(run.score === 3 ? 6 : 9))
}
$('moon').onclick = () => {
  if (night === undefined) return
  night = !night
  save()
  close()
}
$('retry').onclick = () => {
  if (run) play(run.course)
}
$('leave').onclick = leave

function mission() {
  if (run) {
    if (!run.started) return '星をタップして追おう　｜　動くと開始'
    if (run.flight.lifted) return '時間停止中　｜　高い星を集めよう'
    return '光る星に飛び込もう　｜　残り ' + (run.stars.length - run.score) + ' 個'
  }
  if (f.automatic) return '種のまわりを周回中…'
  if (f.trail.length > 6)
    return '自分の糸に戻ろう　｜　' + Math.ceil(f.distance) + ' / ' + threadLength + ' m'
  if (!s.islands.length) return '光る種をタップして、最初の島を織ろう'
  const joined = s.islands.some((a) => a.group !== a.id)
  if (!joined) return '近くの別の種を囲んで、岸を重ねよう'
  if (nearby && nearby.shores.length > 1 && !best) return '橋を一瞬ほどいて、星を追いかけよう'
  if (!(s.found & 128)) return '陽・葉・花の輪をつないで、虹鯨を呼ぼう'
  if (!(s.found & 1)) return '同じ色を二つずつつないで、すべて消そう'
  if (count(s) < 8) return '図鑑を開いて、まだ見ぬ色を探そう'
  const alive = new Set(s.islands.map((i) => i.biome)).size
  return alive === 8 ? '8種の島が共存する海' : '8種の島を同時に残そう　｜　' + alive + ' / 8'
}

function journal() {
  $('best').textContent = best
    ? '最高記録　' + resultText(best)
    : 'どの海域でも全ての星を集めると夜航が解放されます。'
  $('moon').hidden = night === undefined
  $('moon').textContent = night ? '昼の海に戻す' : '夜の海に切り替える'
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
  $('routeInfo').hidden = !plans.size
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
      row.append(detail)
      const plan = plans.get(island)
      if (plan) {
        const start = document.createElement('button')
        start.className = 'raceButton'
        start.textContent = '★ ' + plan.shores.length * 3
        start.setAttribute('aria-label', island.id + ' 番の島で星渡り')
        start.onclick = () => play(plan)
        row.append(start)
      }
      row.append(undo)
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
  panel.scrollTop = 0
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
  url.searchParams.delete('stars')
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
  if (drag || e.button !== 0 || run?.finished) return
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY, drawing: false }
  canvas.setPointerCapture(e.pointerId)
}
function route(x: number, y: number) {
  const pilot = run?.flight ?? f
  const p = renderer.at(x, y)
  if (p && length(pilot.route.at(-1) ?? pilot.pos, p) > 0.38) pilot.route.push(p)
}
canvas.onpointermove = (e) => {
  if (!drag || drag.id !== e.pointerId) return
  if (!drag.drawing && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 5) {
    drag.drawing = true
    const pilot = run?.flight ?? f
    if (run) run.target = undefined
    pilot.route = []
    pilot.automatic = false
    route(drag.x, drag.y)
  }
  if (drag.drawing) route(e.clientX, e.clientY)
}
canvas.onpointerup = (e) => {
  if (!drag || drag.id !== e.pointerId) return
  if (!drag.drawing) {
    if (run) {
      run.flight.route = []
      run.target = renderer.pickStar(e.clientX, e.clientY)
      if (!run.target) route(e.clientX, e.clientY)
      drag = null
      return
    }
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
  if (run) {
    if (e.code === 'Escape') leave()
    else if (e.code === 'KeyR') play(run.course)
    else if (e.code === 'KeyH') open('intro')
    return
  }
  switch (e.code) {
    case 'KeyG':
      if (nearby) play(nearby)
      break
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
  if (run) {
    if (!run.finished) updateRace(run, dt, dir, boost)
  } else fly(f, s, dt, dir, boost, onClose)
  const pilot = run?.flight ?? f
  if (!run && f.moving) {
    active = true
    lastMove = time
  }
  if (time - lastSave > 3 && lastMove > lastSave) {
    lastSave = time
    save()
  }
  renderer.draw(pilot, time, dt, !!drag, active, wide, boost, !!night)
  $('field').hidden = !pilot.lifted || !!run?.finished
  if (time - lastMap > 0.13) {
    lastMap = time
    paint($('radar') as HTMLCanvasElement, run?.sea ?? s, pilot, true, run)
    nearby = run ? undefined : bestCourse(plans, pilot.pos)
    $('launch').hidden = !nearby || pilot.moving || !!drag
    if (nearby)
      $('launch').querySelector('span')!.textContent =
        nearby.shores.length * 3 + ' 星　·　島 ' + nearby.island.id
    $('current').textContent = regionAt(s.key, pilot.pos).name
    $('position').textContent =
      Math.abs(Math.round(pilot.pos.x)) +
      (pilot.pos.x < 0 ? ' W' : ' E') +
      '　' +
      Math.abs(Math.round(pilot.pos.z)) +
      (pilot.pos.z > 0 ? ' S' : ' N')
    $('mission').textContent = mission()
  }
  sound.update(time, pilot.moving && !run?.finished, run ? 6 : (s.islands.at(-1)?.biome ?? 0))
}
updateUI()
const sample = Number(new URL(location.href).searchParams.get('stars'))
if (sample === 3 || sample === 6 || sample === 9) play(practice(sample))
requestAnimationFrame(frame)
