import * as T from 'three'
import { clamp, lerp, random, type Course } from './game.ts'

export type Point = [number, number, number]
export type Paint = string | T.Color
const colors = new Map<string, T.Color>()
export function color(p: Paint) {
  if (typeof p !== 'string') return p
  if (!colors.has(p)) colors.set(p, new T.Color(p))
  return colors.get(p)!
}
export const mix = (a: Paint, b: Paint, t: number) => color(a).clone().lerp(color(b), t)

// Static shapes share vertex colours and a single draw call per stretch of trail.
export class Batch {
  xyz: number[] = []
  rgb: number[] = []
  vertex(p: Point, paint: Paint) {
    const c = color(paint)
    this.xyz.push(...p)
    this.rgb.push(c.r, c.g, c.b)
  }
  tri(a: Point, b: Point, c: Point, paint: Paint) {
    this.vertex(a, paint)
    this.vertex(b, paint)
    this.vertex(c, paint)
  }
  quad(a: Point, b: Point, c: Point, d: Point, p: Paint) {
    this.tri(a, b, c, p)
    this.tri(c, d, a, p)
  }
  box(x: number, y: number, z: number, w: number, h: number, d: number, p: Paint) {
    const a = x - w / 2,
      b = x + w / 2,
      l = z - d / 2,
      r = z + d / 2,
      t = y + h
    this.quad([a, y, r], [b, y, r], [b, t, r], [a, t, r], p)
    this.quad([a, t, l], [b, t, l], [b, t, r], [a, t, r], mix(p, '#ffffff', 0.2))
    this.quad([a, y, l], [a, y, r], [a, t, r], [a, t, l], mix(p, '#081532', 0.47))
    this.quad([b, y, l], [b, y, r], [b, t, r], [b, t, l], p)
    this.quad([a, y, l], [b, y, l], [b, t, l], [a, t, l], p)
    this.quad([a, y, l], [b, y, l], [b, y, r], [a, y, r], mix(p, '#091837', 0.7))
  }
  mesh(fog = true, tint: Paint = '#ffffff') {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.xyz, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.rgb, 3))
    return new T.Mesh(
      g,
      new T.MeshBasicMaterial({ color: color(tint), vertexColors: true, side: T.DoubleSide, fog }),
    )
  }
}

export const palettes = {
  day: {
    sky: '#0050ce',
    middle: '#30b6ff',
    haze: '#d6efff',
    light: '#fffefa',
    shade: '#8bafe6',
    rock: '#22447b',
    distant: '#749fda',
    fog: '#d0eaff',
    tint: '#ffffff',
    snow: '#f6fcff',
    shadow: '#a8c7f1',
    trail: '#cadff9',
  },
  sunset: {
    sky: '#35299b',
    middle: '#ff7180',
    haze: '#ffde93',
    light: '#ffce84',
    shade: '#9960a0',
    rock: '#4a366b',
    distant: '#db889a',
    fog: '#ffc899',
    tint: '#ffcab6',
    snow: '#ffe8df',
    shadow: '#b898d0',
    trail: '#f1c8ce',
  },
  night: {
    sky: '#060a30',
    middle: '#163f8e',
    haze: '#4cd0e9',
    light: '#60d7ff',
    shade: '#172865',
    rock: '#101642',
    distant: '#175198',
    fog: '#3063af',
    tint: '#91b4fb',
    snow: '#a5c9ef',
    shadow: '#5679b6',
    trail: '#82abdf',
  },
}
export type Palette = typeof palettes.day

function peaks(b: Batch, p: Palette, layer: number, seed: number) {
  const rand = random(seed)
  const distance = 354 - layer * 76
  const size = 240
  const lines = 28
  const ridges: number[] = []
  let x = 0
  while (x < size + 40) {
    const h = (0.16 + rand() * 0.17) * (1.1 - layer * 0.23)
    const width = 10 + rand() * 19
    for (let j = 0; j < width; j++)
      ridges.push(h * (1 - 0.54 * Math.abs((2 * j) / width - 1)) + 0.015 * rand())
    x += width
  }
  const columns: Point[][] = []
  for (let i = 0; i <= size; i++) {
    const u = i / size
    const ridge = ridges[i] + Math.sin(i * 7.4) * 0.009
    const foot = (Math.sin(i * 0.21 + 5) + Math.sin(i * 1.9)) * 0.021
    const shift = 0.04 * Math.sin(i * 0.33)
    const column: Point[] = []
    for (let j = 0; j <= lines; j++) {
      const v = j / lines
      const y = lerp(ridge, -0.15, v) + 0.019 * (rand() - 0.5)
      const z = -1 + (foot + 0.19) * v + Math.sin(v * 18 + i) * 0.003 + rand() * 0.013
      column.push([
        distance * ((u - 0.5) * 4 + shift * v + 0.009 * (rand() - 0.5)),
        distance * y,
        distance * z,
      ])
    }
    columns.push(column)
  }
  function face(a: Point, d: Point, c: Point) {
    const n = new T.Vector3()
      .crossVectors(
        new T.Vector3().fromArray(d).sub(new T.Vector3().fromArray(a)),
        new T.Vector3().fromArray(c).sub(new T.Vector3().fromArray(a)),
      )
      .normalize()
    if (n.z < 0) n.negate()
    const y = a[1] / distance
    const sun = n.x * 0.95 + n.y * 0.25 + n.z * 0.08
    const rough = n.y < 0.2 && rand() + y * 1.8 < 0.88 && layer !== 2
    let base = rough
      ? mix(p.rock, p.shade, clamp(sun * 0.62))
      : mix(p.shade, p.light, clamp(0.34 + sun * 1.5))
    if (layer === 2) base = mix(p.rock, p.distant, clamp(0.32 + sun * 0.16))
    base = mix(base, p.haze, clamp(0.09 + (0.2 - y) * 1.5 + (layer === 0 ? 0.18 : 0), 0, 0.76))
    b.tri(a, d, c, base)
  }
  for (let i = 0; i < size; i++)
    for (let j = 0; j < lines; j++) {
      const q = columns[i],
        r = columns[i + 1]
      face(q[j], r[j], q[j + 1])
      face(r[j], r[j + 1], q[j + 1])
    }
}

export function background(c: Course) {
  const p = palettes[c.light]
  const group = new T.Group()
  const night = c.light === 'night'
  const sky = new T.Mesh(
    new T.PlaneGeometry(3200, 1600),
    new T.ShaderMaterial({
      depthWrite: false,
      uniforms: {
        sky: { value: color(p.sky) },
        middle: { value: color(p.middle) },
        mist: { value: color(p.haze) },
        night: { value: night ? 1 : 0 },
        sunY: { value: c.light === 'sunset' ? 0.215 : 0.36 },
      },
      vertexShader: `
      varying vec2 v;
      void main() {
        v=position.xy / 600.;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `
      uniform vec3 sky, middle, mist;
      uniform float sunY,night;
      varying vec2 v;
      void main(){
        float h=max(0.,v.y);
        vec3 col=mix(mist,middle,smoothstep(.04,.32,h));
        col=mix(col,sky,smoothstep(.2,.58,h));
        float d=length(v-vec2(.42,sunY));
        if(night>.5){
          float h0=.31+.055*sin(v.x*6.)+.025*sin(v.x*12.);
          float stripe=sin(48.*v.x+sin(20.*v.x)*3.)*.08+.9;
          col+=vec3(.02,.57,.42)*stripe*exp(-abs(h0-h)*19.)*smoothstep(-.04,.04,h-h0);
        }
        col+=vec3(1.,.91,.62)*(.75*exp(-d*12.)+.23*exp(-d*3.)+1.1*(1.-smoothstep(.034,.036,d)));
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`,
    }),
  )
  sky.position.z = -600
  sky.renderOrder = -9
  group.add(sky)
  const b = new Batch()
  const rand = random(c.seed)
  if (night) {
    for (let i = 0; i < 1050; i++) {
      const x = rand() * 1250 - 625,
        y = rand() * 310,
        z = -480,
        w = rand() * 0.78
      b.tri([x - w, y, z], [x, y + w * 1.6, z], [x + w, y, z], p.light)
    }
  } else {
    for (let i = 0; i < 46; i++) {
      const x = rand() * 1360 - 680,
        y = rand() * 168 + 46
      const w = rand() * 110 + 23
      const paint = mix(p.light, p.middle, 0.25 + 0.3 * rand())
      for (let j = 0; j < 7; j++) {
        const a = x + rand() * w * 0.6,
          t = y + rand() * 6
        b.tri(
          [a, t, -470],
          [a + w * (0.3 + rand()), t + 2, -470],
          [a + w * 0.3, t + 1 + rand() * 6, -470],
          paint,
        )
      }
    }
  }
  for (let l = 0; l < 3; l++) peaks(b, p, l, c.seed + l * 184)
  group.add(b.mesh(false))
  return group
}
