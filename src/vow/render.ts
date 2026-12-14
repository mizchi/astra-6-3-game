import * as T from 'three'
import { clamp, lerp, random } from '../game.ts'
import { arena, gate, step } from './dungeon.ts'
import { figure } from './figures.ts'
import { chapel, flames, skies } from './chapel.ts'
import { dispose, uniforms, tau, glow } from './forge.ts'
import { inks } from './loot.ts'
import type { Point, Battle, Foe, Effect } from './types.ts'

type Flash = Effect & { at: number; life: number }
export function render(canvas: HTMLCanvasElement, overlay: HTMLCanvasElement) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(40, 1, 0.25, 94)
  scene.background = new T.Color('#100f18')
  const ctx = overlay.getContext('2d')!
  let w = 0,
    h = 0,
    k = 0
  function resize() {
    w = innerWidth
    h = innerHeight
    k = Math.min(devicePixelRatio, 1.7, Math.sqrt(2460000 / w / h))
    renderer.setPixelRatio(k)
    renderer.setSize(w, h, false)
    overlay.width = w * k
    overlay.height = h * k
    ctx.setTransform(k, 0, 0, k, 0, 0)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
  }
  resize()
  window.addEventListener('resize', resize)
  const pos = new T.Vector3()
  function project(p: Point, y = 0) {
    pos.set(p.x, y, p.z).project(camera)
    return { x: (pos.x + 1) * w * 0.5, y: (1 - pos.y) * h * 0.5 }
  }
  const ray = new T.Raycaster(),
    plane = new T.Plane(new T.Vector3(0, 1, 0), 0)
  function ground(x: number, y: number) {
    ray.setFromCamera(new T.Vector2((x / w) * 2 - 1, 1 - (y / h) * 2), camera)
    const p = ray.ray.intersectPlane(plane, pos)!
    return { x: p.x, z: p.z }
  }
  function pick(b: Battle, x: number, y: number) {
    let best: Foe | undefined,
      near = Infinity
    for (const f of b.foes) {
      const p = project(f, 1.14 * f.size)
      const d = Math.hypot(p.x - x, (p.y - y) * 0.71)
      if (d < Math.max(23, unit * 0.86 * f.size) && d < near) {
        best = f
        near = d
      }
    }
    return best
  }
  const actors = new Map<Foe, ReturnType<typeof figure>>()
  const knight = figure('knight', 0)
  scene.add(knight.root)
  glow(knight.root, 0, 1.8, 0, '#ffb34d', 2.7, 0.2)
  let area: ReturnType<typeof chapel> | undefined,
    location = '',
    t = 0,
    shake = 0,
    cx = 0,
    cz = 0,
    unit = 35
  let fx: Flash[] = []
  const dust = random(553)
  const motes = Array.from({ length: 115 }, () => [dust(), dust(), dust(), dust()])
  function ring(p: Point, r: number, color: string, width: number, fill?: string) {
    ctx.beginPath()
    for (let i = 0; i <= 54; i++) {
      const q = project(step(p, (i * tau) / 54, r), 0.06)
      ctx.lineTo(q.x, q.y)
    }
    if (fill) {
      ctx.fillStyle = fill
      ctx.fill()
    }
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.stroke()
  }
  function flare(x: number, y: number, r: number, col: string) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, col)
    g.addColorStop(0.3, col + '66')
    g.addColorStop(1, col + '00')
    ctx.fillStyle = g
    ctx.fillRect(x - r, y - r, r * 2, r * 2)
  }
  function label(text: string, x: number, y: number, color: string, font: number, bg = false) {
    ctx.font = 'bold ' + font + 'px Georgia, "Hiragino Mincho ProN",serif'
    ctx.textAlign = 'center'
    if (bg) {
      const width = ctx.measureText(text).width + 18
      ctx.fillStyle = '#0b0807d9'
      ctx.fillRect(x - width / 2, y - font - 4, width, font + 10)
      ctx.strokeStyle = color + '88'
      ctx.lineWidth = 0.8
      ctx.strokeRect(x - width / 2, y - font - 4, width, font + 10)
    }
    ctx.lineWidth = 3
    ctx.strokeStyle = '#0a0608cb'
    ctx.strokeText(text, x, y)
    ctx.fillStyle = color
    ctx.fillText(text, x, y)
  }
  function effects(e: Flash) {
    const a = clamp((t - e.at) / e.life),
      r = e.size ?? 1
    const pt = project(e, 1)
    const ink = {
      ember: '#ff781d',
      rain: '#ffb750',
      frost: '#62deff',
      heal: '#79f783',
      ash: '#ff391d',
      seal: '#c788ff',
      roll: '#e9d5ac',
      level: '#ffda70',
      death: '#c7311c',
      parry: '#a3efff',
      wound: '#ff5543',
      impact: '#ffd393',
      crit: '#ffbc31',
      drop: '#ffffff',
      slash: '#ffcf66',
      hitstop: '#fff2ab',
      salvo: '#84e8ff',
      spark: '#8feaff',
    }[e.type]
    ctx.globalAlpha = clamp(1.28 - a * 1.34)
    if (e.type === 'salvo') {
      flare(pt.x, pt.y, unit * (1 - a) * 1.45, ink)
    } else if (e.type === 'slash') {
      const third = e.text === '3',
        s = e.text === '2' ? 1 : -1
      const arc = third ? tau : 3.32
      ctx.globalCompositeOperation = 'lighter'
      for (let j = 0; j < 3; j++) {
        ctx.beginPath()
        for (let i = 0; i < 46; i++) {
          const f = i / 45
          const angle = (e.angle ?? 0) + s * arc * (f - 0.54 + a * 0.49)
          const v = project(step(e, angle, r * (0.65 + f * 0.36 - j * 0.16)), 0.8 + 0.53 * (1 - f))
          ctx.lineTo(v.x, v.y)
        }
        ctx.lineWidth = (j ? 2 : 5) * (1 - a) * clamp(unit / 35, 0.7, 1.6)
        ctx.strokeStyle = j ? '#ff7317' : '#ffe995'
        ctx.shadowBlur = 14
        ctx.shadowColor = '#ff5a00'
        ctx.stroke()
      }
      ctx.shadowBlur = 0
      ctx.globalCompositeOperation = 'source-over'
    } else if (e.type !== 'drop') {
      if (e.type === 'spark') {
        flare(pt.x, pt.y, unit * (1 - a) * 1.12, ink)
        if (r > 1) ring(e, r * Math.sqrt(a), ink, 1.3, ink + '19')
      }
      if (['ember', 'ash', 'frost', 'seal', 'heal', 'level', 'roll', 'parry'].includes(e.type)) {
        const d = r * (1 - (1 - a) ** 3)
        ring(e, d, ink, 2, ink + '26')
        ring(e, d * 0.83, ink, 1)
        ctx.globalCompositeOperation = 'lighter'
        flare(pt.x, pt.y, unit * r * (0.84 - a * 0.68), ink)
        ctx.globalCompositeOperation = 'source-over'
      }
      const n = e.type === 'ember' || e.type === 'death' || e.type === 'frost' ? 29 : 11
      for (let i = 0; i < n; i++) {
        const angle = i * 2.399 + e.at
        const radius = (0.32 + (i % 7) / 9) * r
        const q = project(
          step(e, angle, radius * a),
          0.7 + Math.sin(Math.PI * a) * (0.5 + (i % 4) * 0.33) - a * 0.46,
        )
        ctx.strokeStyle = i % 3 ? ink : '#fff2cb'
        ctx.lineWidth = (i % 2) + 1
        ctx.beginPath()
        ctx.moveTo(q.x, q.y)
        ctx.lineTo(q.x + Math.sin(angle) * 7 * (1 - a), q.y - Math.cos(angle) * 7 * (1 - a))
        ctx.stroke()
      }
    }
    if (e.text && e.type !== 'slash') {
      const hit = e.type === 'crit' || e.type === 'impact'
      const y = pt.y - (hit ? unit * r : unit * 1.4) - Math.sqrt(a) * 43
      label(
        e.text,
        pt.x + (hit ? 17 * Math.sin(e.at * 25) : 0),
        y,
        e.color ?? (e.type === 'impact' ? '#fff2dd' : ink),
        hit ? (e.type === 'crit' ? 24 : 16) : 15,
        e.type === 'drop',
      )
    }
    ctx.globalAlpha = 1
  }
  function push(e: Effect) {
    if (e.type === 'hitstop') {
      shake = Math.max(shake, (e.size ?? 0) * 2.1)
      return
    }
    if (e.type === 'wound' || e.type === 'crit' || e.type === 'ember' || e.type === 'ash')
      shake = Math.max(shake, e.type === 'wound' ? 0.19 : 0.105)
    fx.push({
      ...e,
      at: t,
      life:
        e.type === 'slash' || e.type === 'salvo' || e.type === 'spark'
          ? 0.205
          : e.type === 'drop'
            ? 1.65
            : e.type === 'roll'
              ? 0.19
              : e.type === 'rain'
                ? 1
                : 0.52,
    })
  }
  function draw(b: Battle, dt: number, hover?: number, cursor?: Point) {
    t += dt
    const p = b.player,
      act = Math.floor(b.depth / 3),
      c = arena(b),
      id = b.seed + '/' + b.depth + '/' + c.narrow
    if (!area || id !== location) {
      if (area) dispose(area.root)
      area = chapel(b.seed, b.depth, c.narrow)
      scene.add(area.root)
      location = id
      cx = p.x
      cz = p.z
      fx = []
      uniforms.centre.value.set(c.x, 0, c.z)
      uniforms.sky.value.copy(new T.Color(skies[act]).convertLinearToSRGB())
      uniforms.flame.value.copy(new T.Color(flames[act]).convertLinearToSRGB())
    }
    uniforms.hero.value.set(p.x, 1, p.z)
    uniforms.clock.value = t
    area.update(t, b.phase === 'clear')
    const high = clamp(1.55 - camera.aspect, 0, 1)
    const boss = b.foes.find((f) => f.kind === 'lord')
    const far = boss ? clamp((p.z - boss.z - 2.2) / 6) : 0
    const depth = 19.2 + high * 7.5 + far * 5.1
    const follow = 1 - Math.exp(-11 * dt)
    shake *= Math.exp(-15 * dt)
    cx = lerp(cx, p.x, follow)
    cz = lerp(cz, p.z, follow)
    const aimZ = cz - 1.58 - far * 1.92
    camera.position.set(
      cx + shake * Math.sin(t * 220),
      depth * 0.82,
      aimZ + depth * 0.627 + shake * Math.cos(t * 190),
    )
    camera.lookAt(cx, 0.48, aimZ)
    camera.updateMatrixWorld()
    unit = h / (0.73 * depth)
    knight.root.position.set(p.x, 0, p.z)
    knight.pose(
      p.face,
      p.walk,
      t,
      p.swing > 0 ? 1 - p.swing / p.swingTime : 0,
      p.combo,
      p.roll > 0 ? 1 - p.roll / 0.31 : 0,
      p.hit * 0.75,
      false,
    )
    for (const [foe, actor] of actors)
      if (!b.foes.includes(foe)) {
        dispose(actor.root)
        actors.delete(foe)
      }
    for (const f of b.foes) {
      let actor = actors.get(f)
      if (!actor) {
        actor = figure(f.kind, act, f.elite)
        scene.add(actor.root)
        actor.root.scale.setScalar(f.size)
        actors.set(f, actor)
      }
      actor.root.position.set(f.x, 0, f.z)
      actor.pose(
        f.face,
        f.walk,
        t,
        f.signal ? 0.14 + 0.7 * (1 - f.signal.left / f.signal.duration) : 0,
        1,
        0,
        f.flash * 5 + (hover === f.id ? 0.115 : 0),
        f.frozen > 0,
      )
    }
    renderer.render(scene, camera)
    ctx.clearRect(0, 0, w, h)
    const vignette = ctx.createRadialGradient(
      w * 0.5,
      h * 0.46,
      h * 0.24,
      w * 0.5,
      h * 0.5,
      Math.hypot(w, h) * 0.55,
    )
    vignette.addColorStop(0, '#04020700')
    vignette.addColorStop(0.73, '#09051240')
    vignette.addColorStop(1, '#030307e1')
    ctx.fillStyle = vignette
    ctx.fillRect(0, 0, w, h)
    for (const q of b.shrines) {
      const v = project(q, 0.77 + Math.sin(t * 3) * 0.16)
      ring(q, 1.2, '#74dfff', 1.8, '#368cdb44')
      ring(q, 1 + Math.sin(t * 4) * 0.1, '#78dae4', 1)
      flare(v.x, v.y, unit * 1.5, '#29b8ff')
      label('✦', v.x, v.y + 9, '#daffff', 25)
    }
    for (const q of b.fields) {
      const after = q.type === 'after'
      const ink = after ? '#d389ff' : '#ff8122'
      const radius = q.radius * (after ? 1 - q.left * 1.9 : 1)
      ring(q, radius, ink + '9e', 1.4, ink + '16')
      for (let j = 0; j < 9; j++) {
        const v = project(
          step(q, t * 0.8 + j * 2.4, radius * (0.2 + j / 12)),
          0.19 + Math.sin(j * 15 + t * 8) * 0.16,
        )
        flare(v.x, v.y, unit * (after ? 0.38 : 0.56), ink)
      }
    }
    if (cursor) ring(cursor, 0.32, '#ffda8f', 1.8)
    for (const f of b.foes) {
      if (f.elite || f.kind === 'lord' || f.id === hover) ring(f, f.size * 0.66, '#db8828', 1.4)
      const q = f.signal
      if (!q) continue
      const life = 1 - q.left / q.duration
      if (q.type === 'volley') {
        const a = project(q, 0.7),
          d = project(step(q, q.angle, 13), 0.7)
        ctx.setLineDash([5, 5])
        ctx.strokeStyle = '#c28effcc'
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.moveTo(a.x, a.y)
        ctx.lineTo(d.x, d.y)
        ctx.stroke()
        ctx.setLineDash([])
        flare(a.x, a.y - 1.3 * unit, unit * (0.3 + 0.45 * life), '#bf68ff')
      } else {
        ring(q, q.radius, '#ff5a28', 2, '#b52c0929')
        ring(q, q.radius * life, '#ff9e42', 1.6, '#ff33144c')
      }
    }
    for (const o of b.omens) {
      const ink = act === 1 ? '#61b7fa' : '#ff561d',
        f = 1 - o.left / o.duration
      ring(o, o.radius, ink, 2.5, ink + '32')
      ring(o, o.radius * f, ink, 1.5, ink + '4d')
      const a = project(o)
      ctx.save()
      ctx.translate(a.x, a.y)
      ctx.scale(1, 0.76)
      ctx.rotate(t * 2)
      ctx.beginPath()
      for (let i = 0; i <= 5; i++) {
        const r = unit * o.radius * 0.86,
          u = i * tau * 0.4
        ctx.lineTo(Math.cos(u) * r, Math.sin(u) * r)
      }
      ctx.strokeStyle = ink
      ctx.lineWidth = 1.45
      ctx.stroke()
      ctx.restore()
      label('!', a.x, a.y - unit * (1 + f * 0.8), ink, 23)
    }
    for (const ember of b.ash) {
      const s = project(ember, 0.1)
      ctx.globalAlpha = clamp(ember.life)
      ring(ember, 0.42, '#de661f', 1.3, '#ff630d47')
      flare(s.x, s.y, unit * 0.67, '#f33909')
      label('✦', s.x, s.y + 6, '#ffcf61', 17)
      ctx.globalAlpha = 1
    }
    for (const drop of b.drops) {
      const a = project(drop),
        color = inks[drop.item.rank]
      const ray = ctx.createLinearGradient(a.x, a.y, a.x, a.y - 2.9 * unit)
      ray.addColorStop(0, color)
      ray.addColorStop(1, color + '00')
      ctx.fillStyle = ray
      ctx.fillRect(a.x - 2, a.y - unit * 2.9, 4, unit * 2.9)
      flare(a.x, a.y, unit * 0.61, color)
      label(drop.item.name, a.x, a.y - 19, color, 12, true)
    }
    for (const f of b.foes) {
      const a = project(f, 2.45 * f.size)
      if (f.kind !== 'lord') {
        const width = clamp(unit * 1.04, 30, 65) * f.size
        ctx.fillStyle = '#0f090a'
        ctx.fillRect(a.x - width / 2 - 1, a.y - 2, width + 2, 6)
        ctx.fillStyle = f.elite ? '#e9a64a' : f.frozen > 0 ? '#6edff1' : '#b52522'
        ctx.fillRect(a.x - width / 2, a.y, (width * f.hp) / f.max, 3)
        if (f.elite) label('◆', a.x, a.y - 6, '#ffc976', 11)
      }
      if (f.marks) label('♦'.repeat(f.marks), a.x, a.y - 4, '#ffb246', 15)
    }
    ctx.globalCompositeOperation = 'lighter'
    for (const m of b.missiles) {
      const h = (time: number) => 1.02 + 0.82 * Math.sin((Math.PI * time) / m.duration)
      const a = project(m, h(m.time))
      let prev = project(m.trail[0], h(m.time - (m.trail.length - 1) / 60))
      for (let i = 1; i < m.trail.length; i++) {
        const q = project(m.trail[i], h(m.time - (m.trail.length - i - 1) / 60))
        ctx.beginPath()
        ctx.moveTo(prev.x, prev.y)
        ctx.lineTo(q.x, q.y)
        const k = i / m.trail.length
        ctx.strokeStyle = '#166fff7a'
        ctx.lineWidth = unit * 0.24 * k
        ctx.stroke()
        ctx.strokeStyle = '#a4ffff'
        ctx.lineWidth = unit * 0.075 * k
        ctx.stroke()
        prev = q
      }
      flare(a.x, a.y, unit * 0.91, '#42aeff')
      flare(a.x, a.y, unit * 0.31, '#efffff')
    }
    ctx.globalCompositeOperation = 'source-over'
    for (const q of b.bolts) {
      const a = project(q, 0.94)
      flare(a.x, a.y, unit * 0.73, '#bb50ff')
      ctx.fillStyle = '#fff4fc'
      ctx.beginPath()
      ctx.arc(a.x, a.y, unit * 0.13, 0, tau)
      ctx.fill()
    }
    fx = fx.filter((e) => t - e.at < e.life)
    for (const e of fx) effects(e)
    if (b.phase === 'clear') {
      const v = project(gate(b.depth), 1.24)
      const x = clamp(v.x, 85, w - 85),
        y = clamp(v.y, 109, h - 165)
      flare(x, y, unit * 1.2, '#ffaf3e')
      label('▲  次の間へ', x, y, '#ffdc93', 14, true)
    }
    for (const [x, y, d, f] of motes) {
      const a = (x + Math.sin(t * 0.44 + f * 20) * 0.023) * w,
        v = ((((y + 1 - t * (0.05 + 0.04 * d)) % 1) + 1) % 1) * h
      ctx.fillStyle = f > 0.29 ? flames[act] + 'b5' : '#f4cc9693'
      ctx.fillRect(a, v, 1.2 + d, 1.3 + d * 2.6)
    }
    if (p.hit > 0.01 || p.hp < b.stats.hp * 0.3) {
      const red = ctx.createRadialGradient(
        w * 0.5,
        h * 0.52,
        h * 0.21,
        w * 0.5,
        h * 0.5,
        Math.hypot(w, h) * 0.5,
      )
      red.addColorStop(0, '#78040000')
      red.addColorStop(1, '#b90500eb')
      ctx.globalAlpha = clamp(p.hit * 3 + (p.hp < b.stats.hp * 0.3 ? 0.31 + Math.sin(t * 4) * 0.08 : 0))
      ctx.fillStyle = red
      ctx.fillRect(0, 0, w, h)
      ctx.globalAlpha = 1
    }
  }
  return { draw, pick, ground, push }
}
