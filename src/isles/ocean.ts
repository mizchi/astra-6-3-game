import * as T from 'three'
import { Batch, type Point as V } from '../landscape.ts'
import { random } from '../game.ts'
import { orb } from './scenery.ts'
import { regions } from './world.ts'

const tau = Math.PI * 2
const vertexShader = `
  varying vec3 vPos;
  void main(){
    vec4 world=modelMatrix*vec4(position,1.);
    vPos=world.xyz;
    gl_Position=projectionMatrix*viewMatrix*world;
  }
`
export function ocean() {
  const clock = { value: 0 },
    night = { value: 0 }
  const palettes = regions.map((r) =>
    [r.low, r.high, r.sky].map((c) => new T.Color(c).convertLinearToSRGB()),
  )
  const [low, high, heavens] = palettes[0].map((c) => ({ value: c.clone() }))
  const water = new T.Mesh(
    new T.PlaneGeometry(1150, 1150),
    new T.ShaderMaterial({
      uniforms: { clock, low, high, night },
      vertexShader,
      fragmentShader: `
      varying vec3 vPos;
      uniform float clock,night;
      uniform vec3 low,high;
      float hash(vec2 p){
        vec3 v=fract(p.xyx*vec3(.1031,.11369,.13787));
        v+=dot(v,v.yzx+19.19);
        return fract((v.x+v.y)*v.z);
      }
      float noise(vec2 p){
        vec2 i=floor(p), f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      void main(){
        vec3 dir=normalize(vPos-cameraPosition);
        float d=distance(cameraPosition,vPos);
        vec2 p=vPos.xz;
        float t=clock*.34;
        float banks=noise(p*.054+t*.04)+noise(p*.174-t*.09)*.19;
        vec3 c=mix(low,high,smoothstep(.06,.94,banks));
        float wave=noise(p*vec2(.46,2.3)+vec2(t,t*.6))*.55+.45*noise(p*vec2(.78,3.8)+vec2(-t,t*.76));
        float glint=pow(max(0.,dot(normalize(vec3(-.55,-.32,-1.)),dir)),16.);
        c+=vec3(.12,.25,.25)*(wave-.4);
        c+=vec3(.62,.68,.62)*smoothstep(.79-glint*.12,.85-glint*.086,wave)*(.45+.6*glint);
        c+=glint*vec3(.13,.17,.11);
        c+=vec3(.11,.17,.15)*smoothstep(.89,.96,noise(p*vec2(.38,5.1)+vec2(.2,t)));
        c=mix(c,vec3(.41,.79,.89),smoothstep(48.,167.,d));
        c=mix(c,vec3(.89,.98,.97),smoothstep(155.,316.,d));
        if (night>0.001) {
          vec3 ink=mix(vec3(.035,.062,.208),vec3(.115,.37,.53),banks);
          ink+=vec3(.1,.17,.25)*(wave-.44);
          ink+=vec3(.29,.19,.5)*smoothstep(.71,.85,wave);
          ink+=vec3(.36,.21,.3)*smoothstep(26.,148.,d);
          ink+=vec3(.45,.85,1.)*smoothstep(.91,.99,noise(p*2.3))*smoothstep(.26,.7,wave);
          c=mix(c,ink,night);
        }
        gl_FragColor=vec4(c,1.);
      }`,
    }),
  )
  water.rotation.x = -Math.PI / 2
  const sky = new T.Mesh(
    new T.SphereGeometry(420, 30, 16),
    new T.ShaderMaterial({
      vertexShader,
      uniforms: { heavens, night },
      side: T.BackSide,
      depthWrite: false,
      fragmentShader: `
      varying vec3 vPos;
      uniform vec3 heavens;
      uniform float night;
      void main(){
        vec3 ray=normalize(vPos-cameraPosition);
        vec3 c=mix(vec3(.92,.99,.96),heavens,smoothstep(-.018,.22,ray.y));
        c=mix(c,mix(vec3(.68,.53,.86),vec3(.054,.09,.26),smoothstep(-.04,.19,ray.y)),night);
        float d=length(ray-normalize(vec3(-.54,.17,-1.)));
        c+=vec3(1.,.81,.46)*(.56*exp(-d*8.)+.7*(1.-smoothstep(.039,.041,d)))*(1.-night);
        if(night>.001) {
          vec2 point=ray.xy/max(.01,-ray.z);
          vec2 cell=point*54.;
          float r=fract(sin(dot(floor(cell),vec2(87.4,261.7)))*7428.53);
          float star=1.-smoothstep(.012,.094,length(fract(cell)-vec2(r*.65+.16,.45)));
          vec2 moon=point-vec2(.09,.074);
          float disc=1.-smoothstep(.030,.031,length(moon));
          float cut=smoothstep(.028,.029,length(moon-vec2(.013,.009)));
          c+=night*(vec3(.96,.96,.74)*disc*cut+vec3(.3,.44,.6)*exp(-length(moon)*23.));
          c+=night*star*step(.76,r)*smoothstep(0.,.05,ray.y);
        }
        gl_FragColor=vec4(c,1.);
      }`,
    }),
  )
  sky.renderOrder = -8
  const b = new Batch(),
    rand = random(749)
  for (let i = 0; i < 115; i++) {
    const theta = (tau * i) / 115,
      x = 155 * Math.cos(theta),
      z = 155 * Math.sin(theta)
    const h = rand() * 17 + 3,
      w = rand() * 17 + 12
    const shift = rand() * 8 - 4
    for (let j = 0; j < 9; j++) {
      const foot = (k: number, v: number): V => [
        x + w * v * Math.cos((tau * k) / 9) + (1 - v) * shift,
        v === 1 ? -2 : h * (0.67 + 0.08 * Math.cos((k * tau) / 3)),
        z + w * v * Math.sin((tau * k) / 9),
      ]
      b.quad(
        foot(j, 1),
        foot(j, 0.36),
        foot(j + 1, 0.36),
        foot(j + 1, 1),
        j % 3 === 0 ? '#5f98b7' : '#3381af',
      )
      b.tri([x + shift, h, z], foot(j, 0.36), foot(j + 1, 0.36), j % 3 === 0 ? '#d4eeed' : '#6cb7cd')
    }
  }
  const hills = b.mesh()
  const clouds = new Batch()
  for (let i = 0; i < 18; i++) {
    const x = rand() * 400 - 200,
      y = 12 + rand() * 44,
      z = -145 - rand() * 54
    for (let j = 0; j < 5; j++)
      orb(clouds, x + j * 5, y, z, 4 + rand() * 8, '#ffffff', 1, 0.3 + rand() * 0.43)
  }
  const cloudMesh = clouds.mesh(false)
  cloudMesh.material.transparent = true
  cloudMesh.material.opacity = 0.57
  const birds = new Batch()
  for (let i = 0; i < 21; i++) {
    const x = rand() * 86 - 43,
      y = 5 + rand() * 11,
      z = -rand() * 60 - 5
    for (const d of [-1, 1]) {
      birds.tri(
        [x, y, z],
        [x + d * 0.5, y + 0.19, z - 0.2],
        [x + d * 0.25, y + 0.03, z + 0.12],
        '#ffffff',
      )
      birds.tri(
        [x + d * 0.5, y + 0.19, z - 0.2],
        [x + d * 0.25, y + 0.03, z + 0.12],
        [x + d * 0.9, y + 0.12, z + 0.21],
        '#edfafe',
      )
    }
  }
  const flock = birds.mesh()
  function update(
    time: number,
    cam: T.Camera,
    region: (typeof regions)[number],
    dt: number,
    dark: boolean,
  ) {
    night.value += ((dark ? 1 : 0) - night.value) * (1 - Math.exp(-dt * 6))
    const colors = palettes[regions.indexOf(region)]
    const factor = time < 0.15 ? 1 : 1 - Math.exp(-dt * 0.87)
    low.value.lerp(colors[0], factor)
    high.value.lerp(colors[1], factor)
    heavens.value.lerp(colors[2], factor)
    clock.value = time
    sky.position.copy(cam.position)
    const { x, z } = cam.position
    water.position.set(x, 0, z)
    hills.position.set(x, 0, z)
    cloudMesh.position.set(x + Math.sin(time * 0.016) * 25, 0, z)
    flock.position.set(x + Math.sin(time * 0.19) * 14, Math.sin(time * 1.3) * 0.46, z)
    flock.rotation.y = 0.21 * Math.sin(time * 0.21)
  }
  return { objects: [sky, water, hills, cloudMesh, flock], update }
}

export function glider() {
  const b = new Batch()
  const nose: V = [0, 0.11, -1.96],
    keel: V = [0, -0.36, 0.73]
  for (const d of [-1, 1]) {
    const tip: V = [2.04 * d, 0.25, 1.16],
      fold: V = [d * 0.27, 0.035, 0.62]
    b.tri(nose, keel, fold, d > 0 ? '#a3221d' : '#d54126')
    b.tri(nose, tip, fold, d > 0 ? '#fa3928' : '#ff6338')
    const panel = (v: number): V => [tip[0] * v + fold[0] * (1 - v), 0.046 + v * 0.218, 0.62 + 0.54 * v]
    b.tri([0, 0.131, -1.86], panel(0.56), panel(0.69), '#fff3ca')
    b.tri([0, 0.133, -1.87], panel(0.76), panel(0.805), '#ffcc66')
    b.tri(fold, tip, [1.71 * d, 0.046, 0.97], '#c33124')
  }
  b.tri([0, 0.125, -1.91], [0, 0.11, 0.72], [0, 0.75, 0.94], '#ffa01e')
  return b.mesh(false)
}

export function whale() {
  const b = new Batch()
  const back = '#24799d'
  orb(b, 0, 0, 0, 1.33, back, 2.24, 0.82)
  orb(b, 0, -0.41, -0.5, 1.18, '#fff8db', 2.16, 0.62)
  orb(b, 0, 0.07, 2.43, 0.68, back, 2.49, 0.91)
  for (const d of [-1, 1]) {
    b.tri([0, 0.18, 3.85], [d * 2, 0.58, 4.68], [d * 0.48, 0.06, 3.26], back)
    b.tri([0, 0.3, 0.22], [d * 3.15, 0.09, 1.7], [d * 1.01, -0.41, -0.67], '#48acc4')
    orb(b, d * 1.11, -0.08, -1.19, 0.118, '#182849')
    for (let j = 0; j < 4; j++) orb(b, d * 0.96, 0.49, 0.39 * j, 0.091, '#fff8cf')
  }
  return b.mesh()
}
