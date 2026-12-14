import type { Effect } from './types.ts'
export class Music {
  enabled = true
  private ctx?: AudioContext
  private main?: GainNode
  private noise?: AudioBuffer
  private beat = 0
  private next = 0
  open() {
    if (!this.enabled || !window.AudioContext) return
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume()
      return
    }
    const c = (this.ctx = new AudioContext())
    this.main = c.createGain()
    this.main.gain.value = 0.48
    this.main.connect(c.destination)
    this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate)
    const data = this.noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  }
  toggle() {
    this.enabled = !this.enabled
    this.open()
    if (this.ctx) this.main?.gain.setTargetAtTime(this.enabled ? 0.48 : 0, this.ctx.currentTime, 0.035)
  }
  private note(hz: number, end: number, span: number, vol: number, noise = false, delay = 0) {
    const c = this.ctx
    if (!c || !this.enabled) return
    const at = c.currentTime + delay,
      g = c.createGain()
    g.connect(this.main!)
    g.gain.setValueAtTime(0, at)
    g.gain.linearRampToValueAtTime(vol, at + 0.014)
    g.gain.exponentialRampToValueAtTime(0.0001, at + span)
    if (noise) {
      const voice = c.createBufferSource()
      voice.buffer = this.noise!
      const filter = c.createBiquadFilter()
      filter.type = 'bandpass'
      filter.Q.value = 0.88
      filter.frequency.setValueAtTime(hz, at)
      filter.frequency.exponentialRampToValueAtTime(end, at + span)
      voice.connect(filter).connect(g)
      voice.start(at)
      voice.stop(at + span)
    } else {
      const voice = c.createOscillator()
      voice.type = span > 1 ? 'triangle' : 'sine'
      voice.frequency.setValueAtTime(hz, at)
      voice.frequency.exponentialRampToValueAtTime(end, at + span)
      voice.connect(g)
      voice.start(at)
      voice.stop(at + span)
    }
  }
  sound(e: Effect) {
    switch (e.type) {
      case 'hitstop':
        this.note(161, 28, 0.31, (e.size ?? 0) * 6.3)
        this.note(3700, 300, 0.13, 0.38, true)
        break
      case 'salvo':
        for (let i = 0; i < (e.size ?? 3); i++)
          this.note(500 + 135 * i, 1550 + i * 95, 0.19, 0.087, false, i * 0.039)
        this.note(550, 5400, 0.26, 0.32, true)
        break
      case 'spark':
        this.note(2100, 780, 0.15, 0.048)
        break
      case 'slash':
        this.note(5200, 130, 0.31, 0.45, true)
        this.note(170, 36, 0.3, 0.34)
        break
      case 'roll':
        this.note(1650, 220, 0.33, 0.36, true)
        break
      case 'impact':
      case 'crit':
        this.note(132, 39, 0.24, 0.24)
        this.note(2600, 270, 0.17, 0.27, true)
        break
      case 'death':
        this.note(440, 63, 0.51, 0.2, true)
        break
      case 'ash':
      case 'wound':
      case 'rain':
        this.note(92, 21, 0.69, 0.66)
        this.note(1730, 90, 0.98, 0.68, true)
        break
      case 'drop':
      case 'heal':
      case 'level':
        this.note(784, 784, 1.3, 0.09)
        this.note(1174, 1174, 1.5, 0.08, false, 0.14)
        break
      case 'frost':
      case 'parry':
        this.note(6300, 900, 0.85, 0.54, true)
        this.note(1400, 1070, 0.91, 0.16)
        break
    }
  }
  tick() {
    if (!this.ctx || !this.enabled || this.ctx.currentTime < this.next) return
    const root = [55, 55, 65.41, 51.91][Math.floor(this.beat / 8) % 4]
    if (this.beat % 4 === 0) {
      this.note(root, root, 4, 0.14)
      this.note(root * 1.501, root * 1.498, 4, 0.088)
      this.note(290, 110, 1.9, 0.096, true)
    }
    if (this.beat % 8 === 2) this.note(root * 6, root * 6.01, 3, 0.052)
    if (this.beat % 2 === 0) this.note(93, 30, 0.54, 0.21)
    this.beat++
    this.next = this.ctx.currentTime + 0.54
  }
}
