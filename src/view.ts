import * as T from 'three'
import { center, clamp, lerp, rampBelow, type Run, type GameEvent } from './game.ts'
import { background, palettes } from './landscape.ts'
import { dispose, Trail } from './trail.ts'
import { makeRider } from './rider.ts'

function spray() {
  const count = 340
  const paint = ['#ffffff', '#b0dbff', '#ff9a00', '#ffde0c', '#4cedff'].map((c) => new T.Color(c))
  const mesh = new T.InstancedMesh(
    new T.OctahedronGeometry(1),
    new T.MeshBasicMaterial({ transparent: true, opacity: 0.94, depthWrite: false }),
    count,
  )
  mesh.frustumCulled = false
  mesh.setColorAt(0, paint[0])
  const flakes = Array.from({ length: count }, () => ({
    p: new T.Vector3(),
    v: new T.Vector3(),
    life: 0,
    kind: 0,
  }))
  const temp = new T.Object3D()
  let cursor = 0
  function add() {
    cursor = (cursor + 1) % count
    return flakes[cursor]
  }
  function burst(r: Run, e: GameEvent) {
    if (e.type !== 'ring' && e.type !== 'bolt' && e.type !== 'gate') return
    const n = e.type === 'bolt' ? 19 : 50
    for (let i = 0; i < n; i++) {
      const f = add()
      const angle = (i / n) * 2 * Math.PI
      const dx = Math.sin(angle),
        dy = Math.cos(angle)
      const speed = 3 + Math.random() * 4
      f.p.set(r.x + dx * 0.36, r.height + 0.94 + dy * 0.36, -r.s - 0.4)
      f.v.set(dx * speed, dy * speed + 2, -r.speed * 0.8 - Math.random() * 4)
      f.kind = e.type === 'gate' ? 4 : 2 + (i % 2)
      f.life = 0.3 + Math.random() * 0.2
    }
  }
  return {
    mesh,
    burst,
    update(r: Run, dt: number) {
      const strength = Math.abs(r.vx) / 13 + r.compression * 2 + (r.crash ? 3 : 0)
      const n = r.height > 0.25 && !r.crash ? 0 : Math.floor((70 + strength * 340) * dt + Math.random())
      for (let i = 0; i < n; i++) {
        const f = add()
        f.kind = r.boosting && i % 2 === 0 ? 4 : Math.random() > 0.32 ? 0 : 1
        const dir = Math.random() > 0.56 + r.vx * 0.025 ? 1 : -1
        f.p.set(r.x + dir * Math.random() * 0.3, r.height + 0.07, -r.s + 0.44)
        f.v.set(
          (2 + strength * 3) * dir * Math.random(),
          (2.9 + strength * 3) * Math.random(),
          -r.speed * 0.64,
        )
        f.life = 0.25 + Math.random() * 0.31
      }
      let active = 0
      for (const f of flakes) {
        if (f.life <= 0) continue
        f.life -= dt
        f.p.addScaledVector(f.v, dt)
        f.v.y -= 13 * dt
        if (f.p.y < 0) continue
        temp.position.copy(f.p)
        const w = f.life * (f.kind > 1 ? 0.124 : 0.112)
        temp.scale.set(w, w * (f.kind > 1 ? 2 : 1), w * (f.kind === 4 ? 6 : 1))
        temp.rotation.z = f.life * 6
        temp.updateMatrix()
        mesh.setColorAt(active, paint[f.kind])
        mesh.setMatrixAt(active++, temp.matrix)
      }
      mesh.count = active
      mesh.instanceMatrix.needsUpdate = true
      mesh.instanceColor!.needsUpdate = true
    },
  }
}

function tracks() {
  const count = 100
  const mesh = new T.InstancedMesh(
    new T.BoxGeometry(0.148, 0.01, 1),
    new T.MeshBasicMaterial({ color: '#6d97d8', transparent: true, opacity: 0.38 }),
    count,
  )
  mesh.frustumCulled = false
  mesh.count = 0
  const dummy = new T.Object3D()
  let prev: T.Vector3 | undefined
  let i = 0
  return {
    mesh,
    update(r: Run) {
      if (r.height > 0.09) {
        prev = undefined
        return
      }
      const p = new T.Vector3(r.x, 0.029, -r.s)
      if (!prev) {
        prev = p
        return
      }
      const length = prev.distanceTo(p)
      if (length < 0.14) return
      dummy.position.lerpVectors(prev, p, 0.5)
      dummy.rotation.y = Math.atan2(prev.x - p.x, prev.z - p.z)
      dummy.scale.z = length + 0.03
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
      mesh.count = Math.min(count, mesh.count + 1)
      mesh.instanceMatrix.needsUpdate = true
      i = (i + 1) % count
      prev = p
    },
  }
}

function makeGhost() {
  const model = makeRider()
  const tint = new T.MeshBasicMaterial({ color: 0x0088e5, transparent: true, opacity: 0.38 })
  model.root.traverse((obj) => {
    if (obj instanceof T.Mesh) {
      obj.material.dispose()
      obj.material = tint
    }
  })
  return {
    root: model.root,
    update(r: Run, ghost: Run) {
      const ahead = ghost.s - r.s
      const separation = Math.hypot(ahead, r.x - ghost.x)
      model.root.visible = !ghost.finished && ahead > -1 && ahead < 85 && separation > 1.35
      if (model.root.visible) {
        tint.opacity = 0.45 * clamp((separation - 1.35) / 3) * clamp((85 - ahead) / 15)
        model.pose(ghost)
      }
    },
  }
}

function instance(run: Run, ghost: Run | null) {
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(62, 1, 0.08, 800)
  const mountain = background(run.course)
  const trail = new Trail()
  const p = palettes[run.course.light]
  scene.fog = new T.Fog(p.fog, 19, 166)
  const rider = makeRider()
  const rival = ghost ? makeGhost() : null
  if (rival) scene.add(rival.root)
  const sun = new T.DirectionalLight('#ffedd7', 2.28)
  sun.position.set(6, 9, 4)
  const rim = new T.DirectionalLight('#82ceff', 2)
  rim.position.set(-4, 3, -6)
  const powder = spray(),
    mark = tracks()
  const shade = new T.Mesh(
    new T.CircleGeometry(1, 18),
    new T.MeshBasicMaterial({ color: '#193992', transparent: true, opacity: 0.34 }),
  )
  shade.rotation.x = -Math.PI / 2
  scene.add(
    mountain,
    trail.root,
    new T.HemisphereLight('#e0eeff', '#afbeef', 1.83),
    sun,
    rim,
    rider.root,
    powder.mesh,
    shade,
    mark.mesh,
  )
  let leap = 0,
    turn = 0,
    field = 0
  const motion = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.1 : 1
  function update(r: Run, aspect: number, dt: number) {
    trail.update(r)
    rider.pose(r)
    if (ghost) rival?.update(r, ghost)
    powder.update(r, dt)
    mark.update(r)
    leap = lerp(leap, r.height, 1 - Math.exp(-dt * 11))
    turn = lerp(turn, r.vx / 13, 1 - Math.exp(-dt * 5))
    field = lerp(field, r.boosting ? 1 : 0, 1 - Math.exp(-dt * 6))
    const shake = (r.crash * 0.18 + r.compression * 0.054) * motion
    const slope = (center(r.course, r.s + 24) - center(r.course, r.s)) / 24
    const portrait = clamp(1.14 - aspect)
    camera.aspect = aspect
    camera.fov = 62 + portrait * 26 + field * 10 * motion
    camera.updateProjectionMatrix()
    camera.position.set(
      r.x - 1.05 * turn - slope * 1.8,
      3.24 + leap * 0.8 + 0.44 * portrait + shake * Math.sin(r.time * 57),
      -r.s + 5.46 + portrait * 2.8 + leap * 0.26,
    )
    camera.rotation.set(
      -0.202 + 0.006 * leap - 0.048 * portrait + shake * 0.17 * Math.sin(r.time * 64),
      -turn * 0.11 - slope * 0.35,
      -turn * 0.046 * motion,
      'YXZ',
    )
    mountain.position.copy(camera.position)
    mountain.position.x *= 0.87
    mountain.position.y -= 12
    const h = rampBelow(r)
    shade.position.set(r.x - 0.18, h + 0.048, -r.s + 0.13)
    shade.scale.set(0.66 + r.height * 0.064, 1.18 + r.height * 0.07, 1)
    shade.material.opacity = 0.38 / (1 + r.height * 0.52)
    shade.rotation.z = -0.5
  }
  return { scene, camera, update, burst: powder.burst }
}

export function makeView(canvas: HTMLCanvasElement) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  })
  let current: ReturnType<typeof instance> | undefined
  let aspect = 1
  function resize() {
    aspect = innerWidth / innerHeight
    renderer.setPixelRatio(
      Math.min(devicePixelRatio, 1.75, Math.sqrt(3300000 / (innerWidth * innerHeight))),
    )
    renderer.setSize(innerWidth, innerHeight, false)
    if (current) {
      current.camera.aspect = aspect
      current.camera.updateProjectionMatrix()
      renderer.render(current.scene, current.camera)
    }
  }
  window.addEventListener('resize', resize)
  resize()
  return {
    event(r: Run, e: GameEvent) {
      current?.burst(r, e)
    },
    load(r: Run, ghost: Run | null) {
      if (current) dispose(current.scene)
      current = instance(r, ghost)
    },
    draw(r: Run, dt: number) {
      if (!current) return
      current.update(r, aspect, dt)
      renderer.render(current.scene, current.camera)
    },
  }
}
