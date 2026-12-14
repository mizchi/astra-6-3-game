export class Chimes {
  enabled = true
  private ctx?: AudioContext
  private master?: GainNode
  private air?: GainNode
  private swell?: BiquadFilterNode
  private next = 0
  private n = 0
  open() {
    if (!window.AudioContext || !this.enabled) return
    if (!this.ctx) {
      const c = (this.ctx = new AudioContext())
      this.master = c.createGain()
      this.master.gain.value = 0.68
      this.master.connect(c.destination)
      const noise = c.createBuffer(1, c.sampleRate * 3, c.sampleRate)
      const samples = noise.getChannelData(0)
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
      const wave = c.createBufferSource()
      wave.buffer = noise
      wave.loop = true
      this.swell = c.createBiquadFilter()
      this.swell.type = 'lowpass'
      this.swell.frequency.value = 460
      this.air = c.createGain()
      this.air.gain.value = 0.06
      wave.connect(this.swell).connect(this.air).connect(this.master)
      wave.start()
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume()
  }
  toggle() {
    this.enabled = !this.enabled
    this.open()
    if (this.ctx) this.master?.gain.setTargetAtTime(this.enabled ? 0.68 : 0, this.ctx.currentTime, 0.03)
  }
  tone(hz: number, delay = 0, strength = 0.13) {
    if (!this.ctx || !this.master || !this.enabled) return
    const c = this.ctx,
      t = c.currentTime + delay
    for (const harmonic of [1, 2.006, 3.01]) {
      const voice = c.createOscillator(),
        gain = c.createGain()
      voice.frequency.value = hz * harmonic
      gain.gain.setValueAtTime(0, t)
      gain.gain.linearRampToValueAtTime(strength / (harmonic * harmonic), t + 0.026)
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 2.7 / harmonic)
      voice.connect(gain).connect(this.master)
      voice.start(t)
      voice.stop(t + 2.8 / harmonic)
    }
  }
  sing(mask: number) {
    const hz = [293.66, 369.99, 440, 554.37, 659.25, 739.99, 880, 1108.73]
    const melody = [0, ...[1, 2, 4].filter((bit) => mask & bit), 3, mask === 7 ? 7 : 5]
    melody.forEach((i, k) => this.tone(hz[i], k * 0.135))
  }
  update(t: number, moving: boolean, mask: number) {
    if (!this.ctx || !this.enabled) return
    const now = this.ctx.currentTime
    this.air!.gain.setTargetAtTime(moving ? 0.18 : 0.069, now, 0.22)
    this.swell!.frequency.setTargetAtTime(490 + 145 * Math.cos(t * 1.24) + (moving ? 370 : 0), now, 0.27)
    if (t < this.next) return
    this.next = t + 1.71
    this.n++
    const base = [146.83, 185, 220, 246.94, 293.66, 369.99, 440, 493.88]
    this.tone(base[(this.n * 3 + mask) % 8], 0, 0.035)
    if (this.n % 3 === 0) this.tone(base[(this.n + 2) % 5] * 2, 0.49, 0.021)
  }
}
