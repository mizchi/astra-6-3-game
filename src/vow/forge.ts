import * as T from 'three'
import { Batch, type Paint, type Point as V, mix } from '../landscape.ts'
export type { V }
export const tau = Math.PI * 2
export const brass = '#bc8848',
  steel = '#7f8694',
  iron = '#3f4048',
  black = '#19161b',
  gold = '#f6cc79',
  bone = '#d4bc99'
export class Forge extends Batch {
  // Faceted solids built from tapered elliptical cross-sections.
  band(
    x: number,
    y: number,
    z: number,
    base: number,
    top: number,
    h: number,
    c: Paint,
    n = 10,
    depth = 1,
    dx = 0,
    dz = 0,
  ) {
    const v = (i: number, t: number): V => {
      const r = t ? top : base,
        a = ((i + 0.5) * tau) / n
      return [x + dx * t + Math.sin(a) * r, y + t * h, z + dz * t + Math.cos(a) * r * depth]
    }
    for (let i = 0; i < n; i++) {
      const a = v(i, 0),
        b = v(i + 1, 0),
        d = v(i, 1),
        e = v(i + 1, 1)
      this.quad(a, b, e, d, c)
      if (top) this.tri(d, e, [x + dx, y + h, z + dz], mix(c, '#ffffff', 0.045))
      if (base) this.tri(a, b, [x, y, z], c)
    }
  }
  ball(x: number, y: number, z: number, r: number, h: number, d: number, c: Paint, n = 9) {
    for (let i = 0; i < 5; i++) {
      const a = Math.PI * (i / 5 - 0.5),
        b = a + Math.PI / 5
      this.band(
        x,
        y + h * Math.sin(a),
        z,
        r * Math.cos(a),
        r * Math.cos(b),
        h * (Math.sin(b) - Math.sin(a)),
        c,
        n,
        d / r,
      )
    }
  }
  rod(a: V, b: V, r: number, c: Paint, r2 = r) {
    const start = new T.Vector3(...a),
      end = new T.Vector3(...b)
    const axis = end.clone().sub(start).normalize()
    const u = new T.Vector3(0, Math.abs(axis.y) > 0.9 ? 0 : 1, Math.abs(axis.y) > 0.9 ? 1 : 0)
      .cross(axis)
      .normalize()
    const v = axis.clone().cross(u)
    const edge = (i: number, base: T.Vector3, radius: number): V =>
      base
        .clone()
        .addScaledVector(u, Math.cos((i * tau) / 6) * radius)
        .addScaledVector(v, Math.sin((i * tau) / 6) * radius)
        .toArray()
    for (let i = 0; i < 6; i++)
      this.quad(edge(i, start, r), edge(i + 1, start, r), edge(i + 1, end, r2), edge(i, end, r2), c)
  }
}
export const uniforms = {
  clock: { value: 0 },
  hero: { value: new T.Vector3() },
  centre: { value: new T.Vector3() },
  flame: { value: new T.Color(1, 0.28, 0.05) },
  sky: { value: new T.Color(0.66, 0.73, 0.85) },
}
export function solid(b: Forge, actor = false) {
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(b.xyz, 3))
  geometry.setAttribute('color', new T.Float32BufferAttribute(b.rgb, 3))
  const material = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: { ...uniforms, flash: { value: 0 }, ice: { value: 0 }, actor: { value: actor ? 1 : 0 } },
    vertexShader: `
  attribute vec3 color;
  varying vec3 vPos,vColor;
  void main(){
   vec4 w=modelMatrix*vec4(position,1.);
   vColor=sqrt(max(vec3(0.),color)); vPos=w.xyz;
   gl_Position=projectionMatrix*viewMatrix*w;
  }`,
    fragmentShader: `
  varying vec3 vPos,vColor;
  uniform vec3 centre,hero,flame,sky;
  uniform float clock,actor,flash,ice;
  float hash(vec3 p) {
    p=fract(p*.1031);p+=dot(p,p.yzx+33.33);
    return fract((p.x+p.y)*p.z);
  }
  void main(){
   vec3 n=normalize(cross(dFdx(vPos),dFdy(vPos)));
   vec3 e=normalize(cameraPosition-vPos);
   vec3 light=normalize(vec3(-.56,.79,-.32));
   float rim=pow(1.-abs(dot(n,e)),3.);
   float shine=pow(max(0.,dot(n,normalize(e+light))),18.);
   vec3 d=vPos-centre;
   vec3 t=vec3(abs(d.x)-7.55,d.y-1.75,abs(d.z)-5.65);
   float warm=(1.1+.13*sin(clock*8.7+d.z*.36))/(.66+dot(t,t)*.19);
   float lamp=1./(1.+.32*distance(vPos,hero));
   float grit=hash(floor(vPos*22.))-.5;
   vec3 c=vColor*(.34+actor*.29 + sky*(.14+.65*max(0.,dot(n,light)))+warm*flame*.94+lamp*vec3(.39,.24,.08));
   c+=sky*(shine*.38+rim*.2)*(.45+actor*.78);
   c+=vec3(.22,.092,.044)*max(0.,n.x)*actor;
   c*=1.+grit*(.16-actor*.12);
   c*=mix(.54,1.,smoothstep(-.2,1.1,vPos.y));
   c=mix(c,vec3(.42,.82,1.),ice*.65);
   c+=vec3(1.,.75,.48)*flash;
   c=mix(c,vec3(.057,.061,.084),smoothstep(13.,24.,length(vPos-hero))*.91);
   gl_FragColor=vec4(c,1.);
  }`,
  })
  return new T.Mesh(geometry, material)
}
export function place(root: T.Object3D, b: Forge, x: number, y: number, z: number) {
  const m = solid(b, true)
  m.position.set(x, y, z)
  root.add(m)
  return m
}
export function dispose(obj: T.Object3D) {
  obj.removeFromParent()
  obj.traverse((child) => {
    if (child instanceof T.Mesh || child instanceof T.Sprite) {
      if (child instanceof T.Mesh) child.geometry.dispose()
      if (child.material.map && !child.material.map.userData.shared) child.material.map.dispose()
      child.material.dispose()
    }
  })
}
function mistTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const c = canvas.getContext('2d')!
  const grad = c.createRadialGradient(64, 64, 0, 64, 64, 64)
  grad.addColorStop(0, '#fff')
  grad.addColorStop(0.13, '#ffffffb0')
  grad.addColorStop(0.43, '#ffffff41')
  grad.addColorStop(1, '#ffffff00')
  c.fillStyle = grad
  c.fillRect(0, 0, 128, 128)
  const tex = new T.CanvasTexture(canvas)
  tex.userData.shared = true
  return tex
}
let halo: T.Texture | undefined
export function glow(
  parent: T.Object3D,
  x: number,
  y: number,
  z: number,
  c: string,
  r: number,
  opacity: number,
) {
  halo ??= mistTexture()
  const obj = new T.Sprite(
    new T.SpriteMaterial({
      map: halo,
      color: c,
      blending: T.AdditiveBlending,
      opacity,
      depthWrite: false,
      transparent: true,
    }),
  )
  obj.position.set(x, y, z)
  obj.scale.set(r, r, 1)
  parent.add(obj)
  return obj
}
export function shadow(parent: T.Object3D, r: number) {
  halo ??= mistTexture()
  const m = new T.Mesh(
    new T.PlaneGeometry(4 * r, 2.8 * r),
    new T.MeshBasicMaterial({
      map: halo,
      color: '#050305',
      transparent: true,
      opacity: 0.97,
      depthWrite: false,
    }),
  )
  m.rotation.x = -Math.PI / 2
  m.position.y = 0.035
  parent.add(m)
  return m
}
