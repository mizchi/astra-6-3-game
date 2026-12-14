import type { GameEvent, Run } from './game.ts'

// Synth voices share a master bus. The sequencer only runs while riding.
export class Sound {
  enabled = true
  private ctx?: AudioContext
  private master?: GainNode
  private rush?: GainNode
  private noise?: AudioBuffer
  private nextBeat = 0
  private tick = 0

  unlock() {
    if (!this.enabled || !window.AudioContext) return
    if (!this.ctx) {
      const ctx = (this.ctx = new AudioContext())
      this.master = ctx.createGain()
      this.master.gain.value = 0.65
      this.master.connect(ctx.destination)
      this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
      const sample = this.noise.getChannelData(0)
      for (let i = 0; i < sample.length; i++) sample[i] = Math.random() * 2 - 1
      const wind = ctx.createBufferSource()
      wind.buffer = this.noise
      wind.loop = true
      const lp = ctx.createBiquadFilter()
      lp.frequency.value = 640
      this.rush = ctx.createGain()
      this.rush.gain.value = 0
      wind.connect(lp).connect(this.rush).connect(this.master)
      wind.start()
    }
    void this.ctx.resume()
  }
  toggle() {
    this.enabled = !this.enabled
    if (this.enabled) this.unlock()
    if (this.ctx && this.master)
      this.master.gain.setTargetAtTime(this.enabled ? 0.65 : 0, this.ctx.currentTime, 0.018)
    if (this.enabled) this.menu()
  }
  private tone(
    hz: number,
    end: number,
    len: number,
    volume: number,
    kind: OscillatorType = 'sine',
    delay = 0,
  ) {
    if (!this.ctx || !this.master || !this.enabled) return
    const ctx = this.ctx,
      t = ctx.currentTime + delay
    const voice = ctx.createOscillator()
    voice.type = kind
    voice.frequency.setValueAtTime(hz, t)
    voice.frequency.exponentialRampToValueAtTime(end, t + len * 0.75)
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(volume, t + 0.009)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + len)
    voice.connect(gain).connect(this.master)
    voice.start(t)
    voice.stop(t + len)
  }
  private hit(volume: number, len: number, hz: number, delay = 0) {
    if (!this.ctx || !this.master || !this.enabled || !this.noise) return
    const ctx = this.ctx,
      t = ctx.currentTime + delay
    const voice = ctx.createBufferSource()
    voice.buffer = this.noise
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = hz
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(volume, t)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + len)
    voice.connect(filter).connect(gain).connect(this.master)
    voice.start(t)
    voice.stop(t + len)
  }
  menu() {
    this.tone(620, 990, 0.17, 0.13)
  }
  stop() {
    if (this.ctx) this.rush?.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05)
    this.nextBeat = 0
    this.tick = 0
  }
  event(e: GameEvent) {
    switch (e.type) {
      case 'bolt':
        this.tone(990, 1320, 0.16, 0.15)
        break
      case 'ring':
        ;[880, 1110, 1320].forEach((hz, i) => this.tone(hz, hz, 0.36, 0.2, 'sine', i * 0.05))
        break
      case 'gate':
        this.tone(660, 660, 0.23, 0.16)
        this.tone(990, 990, 0.31, 0.15, 'sine', 0.09)
        break
      case 'near':
        this.hit(0.24, 0.24, 3300)
        this.tone(720, 980, 0.2, 0.12)
        break
      case 'air':
        this.hit(0.37, 0.42, 1600)
        break
      case 'trick':
        this.tone(440, 880, 0.17, 0.095, 'triangle')
        break
      case 'landing':
        this.hit(0.64, 0.45, 940)
        this.tone(156, 40, 0.31, 0.36)
        break
      case 'boost':
        this.tone(80, 320, 0.66, 0.22, 'triangle')
        this.hit(0.5, 0.74, 840)
        break
      case 'crash':
        this.hit(0.9, 0.55, 570)
        this.tone(164, 30, 0.64, 0.3, 'sawtooth')
        break
      case 'finish':
        this.stop()
        ;[440, 554, 659, 880, 1109, 1318].forEach((hz, i) =>
          this.tone(hz, hz, 0.72, 0.17, 'triangle', 0.1 * i),
        )
    }
  }
  update(r: Run) {
    if (!this.enabled || !this.ctx) return
    const now = this.ctx.currentTime
    this.rush?.gain.setTargetAtTime(
      0.028 + r.speed * 0.003 + Math.abs(r.vx) * 0.008 + (r.boosting ? 0.15 : 0),
      now,
      0.055,
    )
    if (this.nextBeat < now) this.nextBeat = now
    while (this.nextBeat < now + 0.12) {
      const t = this.nextBeat - now
      const j = this.tick % 16
      const root = [110, 87.31, 130.81, 98][Math.floor(this.tick / 16) % 4]
      if (j % 4 === 0) this.tone(143, 41, 0.25, 0.35, 'sine', t)
      if (j % 8 === 4) this.hit(0.21, 0.16, 1500, t)
      if (j % 2 === 0) this.hit(j % 4 === 2 ? 0.095 : 0.035, 0.066, 7300, t)
      if (j % 4 === 0 || j % 4 === 3) this.tone(root, root, 0.27, 0.118, 'triangle', t)
      if (j % 2 === 0 || r.boosting) {
        const hz = root * [2, 3, 4, 6, 4, 3, 4, 3][Math.floor(j / 2)] * (j % 2 ? 2 : 1)
        this.tone(hz, hz, 0.32, 0.049, 'triangle', t)
      }
      this.nextBeat += 60 / 136 / 4
      this.tick++
    }
  }
}
