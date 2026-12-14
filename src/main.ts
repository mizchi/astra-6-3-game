import { advance, courses, newRun, medal, step, type GameEvent } from './game.ts'
import { makeView } from './view.ts'
import { Sound } from './audio.ts'
import { readRecord, replay, type Best } from './replay.ts'

type Screen = 'title' | 'riding' | 'pause' | 'results' | 'help' | 'error'
const $ = (id: string) => document.getElementById(id)!
const panel = $('panel') as HTMLDialogElement
const sound = new Sound()
const keys = new Set<string>()
const recordKey = () => 'powder-rush.v1.' + courses[choice].light
const format = (n: number) => n.toLocaleString('en-US')
const bests = new Map<string, Best>()
let choice = 0
let screen: Screen = 'title'
let returnTo: 'title' | 'pause' = 'title'
let run = newRun(courses[0])
let race = replay(run.course, null)
let view: ReturnType<typeof makeView> | undefined
let jump = false
let prev = 0,
  accum = 0
let toastTime = 0
let pulse: Animation | undefined
let frameId = 0
let touchMode = matchMedia('(pointer:coarse)').matches

function readBest() {
  const key = recordKey()
  const cached = bests.get(key) ?? null
  try {
    const saved = readRecord(localStorage.getItem(key))
    return cached && cached.score > (saved?.score ?? 0) ? cached : saved
  } catch {
    return cached
  }
}
function select(offset: number) {
  choice = (choice + courses.length + offset) % courses.length
  if (offset) {
    sound.unlock()
    sound.menu()
  }
  $('courseNumber').textContent = 'COURSE 0' + (choice + 1)
  $('courseName').textContent = courses[choice].name
  $('record').textContent = format(readBest()?.score ?? 0)
}
function clearKeys() {
  keys.clear()
  jump = false
  document.querySelectorAll('.down').forEach((el) => el.classList.remove('down'))
}
function change(next: Screen) {
  screen = next
  const title = next === 'title' || (next === 'help' && returnTo === 'title') || next === 'error'
  $('home').hidden = !title
  $('hud').hidden = title || next !== 'riding'
  $('stop').hidden = next !== 'riding'
  $('fullscreen').hidden = next === 'riding' || !document.fullscreenEnabled
  $('how').hidden = next !== 'help'
  $('intermission').hidden = next !== 'pause'
  $('results').hidden = next !== 'results'
  $('back').hidden = next !== 'results' && next !== 'pause'
  $('error').hidden = next !== 'error'
  $('retry').className = next === 'pause' ? 'secondary' : 'action'
  if (next === 'title' || next === 'riding') {
    panel.close()
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
  } else {
    if (!panel.open) panel.showModal()
    const first = panel.querySelector<HTMLButtonElement>('section:not([hidden]) button')
    first?.focus({ preventScroll: true })
  }
  if (next !== 'riding') {
    sound.stop()
    cancelAnimationFrame(frameId)
    clearKeys()
  }
}
function showHelp() {
  sound.unlock()
  sound.menu()
  returnTo = screen === 'pause' ? 'pause' : 'title'
  change('help')
}
function closeHelp() {
  sound.menu()
  change(returnTo)
}
function pause() {
  if (screen === 'riding') change('pause')
}
function resume() {
  sound.unlock()
  change('riding')
  prev = performance.now()
  frameId = requestAnimationFrame(frame)
}
function start() {
  sound.unlock()
  sound.stop()
  cancelAnimationFrame(frameId)
  clearKeys()
  run = newRun(courses[choice])
  race = replay(run.course, readBest())
  try {
    view ??= makeView($('world') as HTMLCanvasElement)
  } catch (e) {
    console.error(e)
    change('error')
    return
  }
  view.load(run, race.ghost)
  view.draw(run, 0)
  $('location').textContent = run.course.name
  pulse?.cancel()
  toastTime = 0
  accum = 0
  updateHud()
  sound.menu()
  resume()
}
function title() {
  select(0)
  change('title')
}
function finish() {
  $('rank').textContent = medal(run)
  $('resultName').textContent = run.course.name + '  /  ' + format(run.course.length) + ' M'
  $('finalScore').textContent = format(run.score)
  $('newBest').hidden = run.score <= (readBest()?.score ?? 0)
  if (!$('newBest').hidden) {
    const record = { score: run.score, inputs: race.inputs }
    bests.set(recordKey(), record)
    try {
      localStorage.setItem(recordKey(), JSON.stringify(record))
    } catch {
      /* in-memory record */
    }
  }
  const stats = [
    ['TIME', run.time.toFixed(2) + ' s'],
    ['TIME BONUS', '+' + format(run.timeBonus)],
    ['GATES', run.gates + ' / ' + run.markers.filter((m) => m.kind === 'gate').length],
    ['SKY RINGS', run.rings + ' / ' + run.markers.filter((m) => m.kind === 'ring').length],
    ['TRICKS', String(run.tricks)],
    ['MAX COMBO', '×' + run.maxCombo],
    ['GOLD', format(run.course.gold) + ' pts'],
  ]
  $('stats').replaceChildren(
    ...stats.flatMap(([name, value]) => {
      const dt = document.createElement('dt'),
        dd = document.createElement('dd')
      dt.textContent = name
      dd.textContent = value
      return [dt, dd]
    }),
  )
  change('results')
}
function notify(e: GameEvent) {
  sound.event(e)
  view?.event(run, e)
  if (!e.label) return
  const toast = $('toast')
  toast.classList.toggle('compact', e.type === 'ring')
  toastTime = run.time + 1.06
  toast.firstElementChild!.textContent = e.label
  toast.lastElementChild!.textContent = e.points ? '+' + format(e.points) : ''
  toast.style.color = e.type === 'crash' ? '#ff7047' : 'white'
  pulse?.cancel()
  pulse = toast.animate(
    [
      { transform: 'scale(.74) rotate(-7deg)', opacity: 0 },
      { transform: 'scale(1.12) rotate(-4deg)', opacity: 1, offset: 0.12 },
      { transform: 'scale(1) rotate(-5deg)', opacity: 1, offset: 0.28 },
      { opacity: 1, offset: 0.78 },
      { opacity: 0, translate: '-50% -22%' },
    ],
    { duration: 1040, fill: 'forwards' },
  )
}
const track = document.querySelector<HTMLElement>('.track i')!
const fuel = document.querySelector<HTMLElement>('.fuel i')!
const streak = document.querySelector<HTMLElement>('#multi i')!
function label(id: string, value: string) {
  if ($(id).textContent !== value) $(id).textContent = value
}
function updateHud() {
  label('speed', String(Math.round(run.speed * 3.6)))
  label('distance', Math.ceil(run.course.length - run.s) + ' M')
  label('points', format(run.score))
  label('combo', String(run.combo))
  $('multi').hidden = run.combo < 2
  streak.style.width = (run.streak / 6.5) * 100 + '%'
  track.style.width = (run.s / run.course.length) * 100 + '%'
  $('ghost').hidden = !race.ghost
  if (race.ghost) $('ghost').style.left = (race.ghost.s / run.course.length) * 100 + '%'
  fuel.style.width = run.fuel + '%'
  $('rush').style.opacity = run.boosting ? '.7' : '0'
  $('impact').style.opacity = run.crash ? '1' : '0'
  $('toast').hidden = run.time >= toastTime
  let tip = ''
  if (run.time >= toastTime) {
    if (run.s < 23) tip = 'オレンジの旗の間を抜けよう'
    if (run.s > 31 && run.s < 65)
      tip = touchMode ? 'JUMP でバーを飛び越えよう' : 'SPACE でバーを飛び越えよう'
    if (run.s > 105 && run.s < 174)
      tip = touchMode ? 'ジャンプ台で JUMP 長押し！' : 'ジャンプ台で ↑ 長押し！'
    if (run.s > 208 && run.s < 254 && !run.boosting)
      tip = touchMode ? '稲妻ボタンでブースト！' : 'SHIFT 長押しでブースト！'
  }
  label('tip', tip)
}
const held = (...codes: string[]) => codes.some((key) => keys.has(key))
function frame(now: number) {
  if (screen !== 'riding') return
  const dt = Math.max(0, Math.min((now - prev) / 1000, 0.1))
  accum += dt
  prev = now
  while (accum >= step && !run.finished) {
    const input = {
      steer: Number(held('ArrowRight', 'KeyD')) - Number(held('ArrowLeft', 'KeyA')),
      jump,
      flip: held('ArrowUp', 'KeyW') || held('TouchJump'),
      boost: held('ShiftLeft', 'ShiftRight'),
    }
    race.step(input)
    advance(run, input, notify)
    jump = false
    accum -= step
  }
  view!.draw(run, dt)
  updateHud()
  if (run.finished) {
    finish()
    return
  }
  sound.update(run)
  frameId = requestAnimationFrame(frame)
}

function toggleSound() {
  sound.toggle()
  $('sound').setAttribute('aria-pressed', String(sound.enabled))
  $('sound')
    .querySelector('use')!
    .setAttribute('href', sound.enabled ? '#audio-on' : '#audio-off')
}
$('sound').onclick = toggleSound
$('fullscreen').onclick = async () => {
  if (document.fullscreenElement) await document.exitFullscreen()
  else await document.documentElement.requestFullscreen()
}
$('guide').onclick = $('pauseGuide').onclick = showHelp
$('closeHelp').onclick = $('gotIt').onclick = closeHelp
$('prev').onclick = () => select(-1)
$('next').onclick = () => select(1)
$('start').onclick = $('retry').onclick = start
$('stop').onclick = pause
$('resume').onclick = resume
$('title').onclick = title
panel.oncancel = (e) => {
  e.preventDefault()
  if (screen === 'help') closeHelp()
  else if (screen === 'pause') resume()
  else title()
}
window.addEventListener('blur', pause)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause()
})
window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.altKey || e.metaKey) return
  if (e.repeat && (e.code === 'Space' || e.code === 'Enter')) e.preventDefault()
  if (e.repeat) return
  if (e.code === 'KeyM') {
    toggleSound()
    return
  }
  if (screen === 'title') {
    if (e.code === 'ArrowLeft') select(-1)
    if (e.code === 'ArrowRight') select(1)
    if ((e.code === 'Enter' || e.code === 'Space') && !(e.target instanceof HTMLButtonElement)) {
      e.preventDefault()
      start()
    }
    return
  }
  if (e.code === 'KeyR' && ['riding', 'pause', 'results'].includes(screen)) {
    start()
    return
  }
  if (screen === 'pause' && e.code === 'KeyP') {
    resume()
    return
  }
  if (screen !== 'riding') return
  if (e.code === 'Escape' || e.code === 'KeyP') {
    e.preventDefault()
    pause()
    return
  }
  if (e.code === 'Space') {
    e.preventDefault()
    jump = true
  }
  keys.add(e.code)
})
window.addEventListener('keyup', (e) => keys.delete(e.code))
document.querySelectorAll<HTMLButtonElement>('[data-key]').forEach((button) => {
  const key = button.dataset.key!
  button.onpointerdown = (e) => {
    e.preventDefault()
    touchMode = true
    button.setPointerCapture(e.pointerId)
    button.classList.add('down')
    if (key === 'Space') {
      jump = true
      keys.add('TouchJump')
    }
    keys.add(key)
  }
  button.onlostpointercapture = () => {
    button.classList.remove('down')
    keys.delete(key)
    if (key === 'Space') keys.delete('TouchJump')
  }
  button.oncontextmenu = (e) => e.preventDefault()
})
title()
