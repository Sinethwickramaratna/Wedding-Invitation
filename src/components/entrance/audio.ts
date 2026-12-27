import { entranceConfig } from '../../config/entranceConfig'

// The context and its sources are created synchronously by a handle gesture.
export class VenueAudio {
  private ctx: AudioContext | null = null
  private master?: GainNode
  private outside?: GainNode
  private surf?: GainNode
  private noise?: AudioBuffer
  private sources: AudioScheduledSourceNode[] = []
  muted = false
  start() {
    try {
      const Audio =
        window.AudioContext ||
        (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!Audio || this.ctx) return
      const ctx = (this.ctx = new Audio())
      void ctx.resume().catch(() => {})
      this.master = ctx.createGain()
      this.master.gain.value = this.muted ? 0 : entranceConfig.audio.volume
      this.master.connect(ctx.destination)
      const buffer = (this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)),
        samples = buffer.getChannelData(0)
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
      this.outside = this.filteredNoise(720, 0.036, true)
      this.surf = this.filteredNoise(340, 0.002, true)
      // Two quiet, distant rustles give the outdoor air a slow irregular swell.
      for (const [rate, amount] of [
        [0.23, 0.007],
        [0.11, 0.004],
      ]) {
        const oscillator = ctx.createOscillator(),
          depth = ctx.createGain()
        oscillator.frequency.value = rate
        depth.gain.value = amount
        oscillator.connect(depth).connect(this.outside.gain)
        oscillator.start()
        this.sources.push(oscillator)
      }
    } catch {
      this.dispose()
    }
  }
  private filteredNoise(cutoff: number, volume: number, loop: boolean) {
    const ctx = this.ctx!,
      src = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter(),
      gain = ctx.createGain()
    src.buffer = this.noise!
    src.loop = loop
    filter.type = 'lowpass'
    filter.frequency.value = cutoff
    gain.gain.value = volume
    src.connect(filter).connect(gain).connect(this.master!)
    src.start()
    this.sources.push(src)
    return gain
  }
  unlock() {
    this.tone(890, 410, 0.07, 0.048, 'sine')
    this.tone(1430, 940, 0.05, 0.025, 'triangle', 0.038)
  }
  open(duration: number) {
    if (!this.ctx) return
    const now = this.ctx.currentTime
    const wood = this.filteredNoise(390, 0.001, false)
    wood.gain.linearRampToValueAtTime(0.062, now + 0.23)
    wood.gain.exponentialRampToValueAtTime(0.001, now + Math.min(1.92, duration))
    this.tone(102, 71, Math.min(1.58, duration), 0.015, 'triangle')
  }
  enter(duration: number) {
    if (!this.ctx) return
    const now = this.ctx.currentTime
    this.surf?.gain.setTargetAtTime(0.026, now, duration / 4)
  }
  private tone(
    start: number,
    end: number,
    seconds: number,
    volume: number,
    type: OscillatorType,
    delay = 0,
  ) {
    if (!this.ctx || !this.master) return
    const ctx = this.ctx,
      o = ctx.createOscillator(),
      g = ctx.createGain(),
      t = ctx.currentTime + delay
    o.type = type
    o.frequency.setValueAtTime(start, t)
    o.frequency.exponentialRampToValueAtTime(end, t + seconds)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(volume, t + 0.012)
    g.gain.exponentialRampToValueAtTime(0.0001, t + seconds)
    o.connect(g).connect(this.master)
    o.start(t)
    o.stop(t + seconds + 0.02)
    o.onended = () => {
      o.disconnect()
      g.disconnect()
    }
  }
  mute(value: boolean) {
    this.muted = value
    if (this.ctx && this.master)
      this.master.gain.setTargetAtTime(
        value ? 0 : entranceConfig.audio.volume,
        this.ctx.currentTime,
        0.035,
      )
  }
  dispose() {
    for (const src of this.sources) {
      try {
        src.stop()
        src.disconnect()
      } catch {
        /* already ended */
      }
    }
    this.sources = []
    if (this.ctx) void this.ctx.close().catch(() => {})
    this.ctx = null
  }
}
