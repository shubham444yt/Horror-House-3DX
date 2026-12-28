// Spatial audio for The Hollow House. Ambient beds and most effects are
// synthesised with the Web Audio API; three licensed recordings are real
// assets served from /audio:
//   horror-long-version.mp3  — title theme
//   female-crying.mp3        — the girl crying somewhere in the house
//   possessed-laugh.mp3      — the laugh after a sighting
// Audio starts on the first user gesture (browser autoplay rules).

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))

export const AUDIO_ASSETS = {
  title: '/audio/horror-long-version.mp3',
  cry: '/audio/female-crying.mp3',
  laugh: '/audio/possessed-laugh.mp3',
}

class AudioEngine {
  constructor() {
    this.ctx = null
    this.ready = false
    this.started = false
    this.vol = { master: 0.8, ambience: 0.75, effects: 0.9 }
    this.paused = false
    this.duck = 1
    this.fear = 0
    this.heartT = 0
    this.breathT = 0
    this.dripT = 0
    this.crackleT = 0
    this.settleT = 0
    this.nodes = {}
    this.buffers = {}
    this.samplePromises = {}
    this.room = 'hall'
    this.time = 0
    this.title = { el: null, src: null, gain: null, want: false, stopTimer: null }
    this.cryVoice = null
    this.laughVoice = null
    this.cryLastAt = -100
    this.laughLastAt = -100
  }

  ensure() {
    if (typeof window === 'undefined') return null
    if (!this.ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext
      if (!Ctx) return null
      try {
        this.ctx = new Ctx({ latencyHint: 'interactive' })
      } catch {
        return null
      }
      this.build()
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {})
    return this.ctx
  }

  build() {
    const ctx = this.ctx
    this.comp = ctx.createDynamicsCompressor()
    this.comp.threshold.value = -14
    this.comp.knee.value = 22
    this.comp.ratio.value = 5
    this.comp.attack.value = 0.004
    this.comp.release.value = 0.22
    this.comp.connect(ctx.destination)

    this.master = ctx.createGain()
    this.master.gain.value = this.vol.master
    this.master.connect(this.comp)

    this.ambBus = ctx.createGain()
    this.ambBus.gain.value = this.vol.ambience
    this.ambBus.connect(this.master)

    this.sfxBus = ctx.createGain()
    this.sfxBus.gain.value = this.vol.effects
    this.sfxBus.connect(this.master)

    this.bodyBus = ctx.createGain()
    this.bodyBus.gain.value = 0.9
    this.bodyBus.connect(this.sfxBus)

    this.buffers.white = this.makeNoise('white', 3)
    this.buffers.brown = this.makeNoise('brown', 4)
    this.ready = true
    this.buildAmbience()
    this.loadSample('cry', AUDIO_ASSETS.cry)
    this.loadSample('laugh', AUDIO_ASSETS.laugh)
  }

  // --- recorded samples ----------------------------------------------------
  loadSample(name, url) {
    if (!this.ctx) return Promise.resolve(null)
    if (this.samplePromises[name]) return this.samplePromises[name]
    const ctx = this.ctx
    this.samplePromises[name] = fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        return res.arrayBuffer()
      })
      .then((data) => new Promise((resolve, reject) => ctx.decodeAudioData(data, resolve, reject)))
      .then((buf) => {
        this.buffers[name] = buf
        return buf
      })
      .catch((err) => {
        console.warn('[audio] could not load sample', url, err?.message || err)
        this.buffers[name] = null
        return null
      })
    return this.samplePromises[name]
  }

  // true while a sample is loaded or still loading; false when the file is missing
  sampleUsable(name) {
    if (this.buffers[name]) return true
    return !!this.samplePromises[name] && this.buffers[name] !== null
  }

  // --- title theme -----------------------------------------------------------
  startTitleMusic() {
    if (typeof window === 'undefined') return
    const ctx = this.ensure()
    if (!ctx) return
    const T = this.title
    T.want = true
    if (T.stopTimer) {
      clearTimeout(T.stopTimer)
      T.stopTimer = null
    }
    if (!T.el) {
      const el = new Audio(AUDIO_ASSETS.title)
      el.loop = true
      el.preload = 'auto'
      T.el = el
      try {
        T.src = ctx.createMediaElementSource(el)
        T.gain = ctx.createGain()
        T.gain.gain.value = 0.0001
        T.src.connect(T.gain)
        T.gain.connect(this.ambBus)
      } catch {
        T.src = null
        T.gain = null
      }
    }
    const p = T.el.play()
    if (p && p.catch) p.catch(() => {})
    if (T.gain) {
      const t = ctx.currentTime
      T.gain.gain.cancelScheduledValues(t)
      T.gain.gain.setValueAtTime(Math.max(0.0001, T.gain.gain.value), t)
      T.gain.gain.setTargetAtTime(1, t, 0.9)
    } else {
      T.el.volume = clamp(this.vol.master * this.vol.ambience, 0, 1)
    }
  }

  stopTitleMusic(fade = 0.9) {
    const T = this.title
    T.want = false
    if (!T.el) return
    if (T.gain && this.ctx) {
      const t = this.ctx.currentTime
      T.gain.gain.cancelScheduledValues(t)
      T.gain.gain.setValueAtTime(Math.max(0.0001, T.gain.gain.value), t)
      T.gain.gain.setTargetAtTime(0.0001, t, Math.max(0.06, fade / 4))
    }
    if (T.stopTimer) clearTimeout(T.stopTimer)
    if (fade <= 0.08 || !T.gain) {
      T.el.pause()
      T.stopTimer = null
      return
    }
    T.stopTimer = setTimeout(() => {
      T.stopTimer = null
      if (!this.title.want && this.title.el) this.title.el.pause()
    }, fade * 1000 + 150)
  }

  silenceAmbience(sec = 0.6) {
    if (!this.ready) return
    const n = this.nodes
    const t = this.ctx.currentTime
    for (const k of ['windGain', 'howlGain', 'droneGain', 'airGain']) {
      if (n[k]) {
        n[k].gain.cancelScheduledValues(t)
        n[k].gain.setTargetAtTime(0, t, Math.max(0.05, sec / 3))
      }
    }
  }

  // Entering the title screen: music up, game beds and voices down.
  enterTitle() {
    this.setPaused(false)
    this.setDuck(1)
    this.stopCry(true)
    this.stopLaugh(true)
    this.silenceAmbience(0.6)
    this.startTitleMusic()
  }

  // --- listener & spatial voices ----------------------------------------------
  setListener(x, y, z, yaw) {
    if (!this.ready) return
    const L = this.ctx.listener
    const t = this.ctx.currentTime
    const fx = -Math.sin(yaw)
    const fz = -Math.cos(yaw)
    if (L.positionX) {
      L.positionX.setTargetAtTime(x, t, 0.03)
      L.positionY.setTargetAtTime(y, t, 0.03)
      L.positionZ.setTargetAtTime(z, t, 0.03)
      L.forwardX.setTargetAtTime(fx, t, 0.03)
      L.forwardY.setTargetAtTime(0, t, 0.03)
      L.forwardZ.setTargetAtTime(fz, t, 0.03)
      L.upX.value = 0
      L.upY.value = 1
      L.upZ.value = 0
    } else if (L.setPosition) {
      L.setPosition(x, y, z)
      L.setOrientation(fx, 0, fz, 0, 1, 0)
    }
  }

  spatialVoice(x, y, z, opts = {}) {
    const ctx = this.ctx
    const muffle = clamp(opts.muffle ?? 0, 0, 1)
    const input = ctx.createGain()
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 16000 * Math.pow(0.035, muffle)
    lp.Q.value = 0.3
    const panner = ctx.createPanner()
    panner.panningModel = 'HRTF'
    panner.distanceModel = 'inverse'
    panner.refDistance = opts.refDistance ?? 1.9
    panner.maxDistance = opts.maxDistance ?? 34
    panner.rolloffFactor = opts.rolloff ?? 1.35
    if (panner.positionX) {
      panner.positionX.value = x
      panner.positionY.value = y
      panner.positionZ.value = z
    } else {
      panner.setPosition(x, y, z)
    }
    const gain = ctx.createGain()
    gain.gain.value = 0.0001
    input.connect(lp).connect(panner).connect(gain).connect(opts.bus || this.ambBus)
    return { input, panner, gain, muffleMul: 1 - muffle * 0.4 }
  }

  // The girl crying in another room. One-shot, positional, never stacking.
  playCry(x, z, opts = {}) {
    if (!this.ready || this.paused || !this.ctx) return false
    const buf = this.buffers.cry
    if (!buf) return false
    if (this.cryVoice) return false
    const t = this.ctx.currentTime
    if (t - this.cryLastAt < 24) return false
    const full = buf.duration - 0.2
    const dur = Math.min(full, opts.dur ?? 9 + Math.random() * 4)
    const offset = Math.random() * Math.max(0, full - dur)
    const voice = this.spatialVoice(x, opts.y ?? 1.2, z, {
      muffle: opts.muffle ?? 0,
      refDistance: 2.3,
      rolloff: opts.rolloff ?? 1.25,
      maxDistance: 36,
      bus: this.ambBus,
    })
    const src = this.ctx.createBufferSource()
    src.buffer = buf
    src.playbackRate.value = 0.95 + Math.random() * 0.07
    const vol = clamp((opts.vol ?? 0.95) * voice.muffleMul, 0, 1.4)
    const g = voice.gain.gain
    const fadeIn = 1.2
    const fadeOut = 1.4
    g.setValueAtTime(0.0001, t)
    g.linearRampToValueAtTime(vol, t + fadeIn)
    g.setValueAtTime(vol, t + Math.max(fadeIn + 0.1, dur - fadeOut))
    g.linearRampToValueAtTime(0.0001, t + dur)
    src.connect(voice.input)
    src.start(t, offset, dur)
    this.cryLastAt = t
    this.cryVoice = { src, voice, endsAt: t + dur }
    src.onended = () => {
      if (this.cryVoice && this.cryVoice.src === src) this.cryVoice = null
    }
    return true
  }

  stopCry(abrupt = true) {
    const v = this.cryVoice
    if (!v || !this.ctx) return
    this.cryVoice = null
    const t = this.ctx.currentTime
    const g = v.voice.gain.gain
    const stopIn = abrupt ? 0.16 : 0.9
    try {
      g.cancelScheduledValues(t)
      g.setValueAtTime(Math.max(0.0001, g.value), t)
      g.linearRampToValueAtTime(0.0001, t + stopIn)
      v.src.stop(t + stopIn + 0.03)
    } catch {
      // source already ended
    }
    if (abrupt) this.cryLastAt = t + 4
  }

  // A quiet chuckle that turns into a short, unsettling laugh.
  playLaugh(x, z, opts = {}) {
    if (!this.ready || this.paused || !this.ctx) return false
    const buf = this.buffers.laugh
    if (!buf) return false
    if (this.laughVoice) return false
    const t = this.ctx.currentTime
    if (!opts.force && t - this.laughLastAt < 34) return false
    const full = buf.duration - 0.08
    const dur = Math.min(full, opts.dur ?? 3.4 + Math.random() * 1.1)
    const offset = Math.random() * Math.max(0, full - dur)
    const voice = this.spatialVoice(x, opts.y ?? 1.65, z, {
      muffle: opts.muffle ?? 0,
      refDistance: opts.refDistance ?? 1.7,
      rolloff: 1.45,
      maxDistance: 28,
      bus: this.sfxBus,
    })
    const src = this.ctx.createBufferSource()
    src.buffer = buf
    src.playbackRate.value = 0.96 + Math.random() * 0.06
    const vol = clamp((opts.vol ?? 0.55) * voice.muffleMul, 0, 1.2)
    const g = voice.gain.gain
    g.setValueAtTime(0.0001, t)
    g.linearRampToValueAtTime(vol * 0.45, t + 1.0)
    g.linearRampToValueAtTime(vol, t + Math.min(1.85, dur * 0.55))
    g.setValueAtTime(vol, t + Math.max(1.9, dur - 0.75))
    g.linearRampToValueAtTime(0.0001, t + dur)
    src.connect(voice.input)
    src.start(t, offset, dur)
    this.laughLastAt = t
    this.laughVoice = { src, voice }
    src.onended = () => {
      if (this.laughVoice && this.laughVoice.src === src) this.laughVoice = null
    }
    return true
  }

  stopLaugh(abrupt = true) {
    const v = this.laughVoice
    if (!v || !this.ctx) return
    this.laughVoice = null
    const t = this.ctx.currentTime
    const stopIn = abrupt ? 0.12 : 0.5
    try {
      const g = v.voice.gain.gain
      g.cancelScheduledValues(t)
      g.setValueAtTime(Math.max(0.0001, g.value), t)
      g.linearRampToValueAtTime(0.0001, t + stopIn)
      v.src.stop(t + stopIn + 0.03)
    } catch {
      // source already ended
    }
  }

  status() {
    return {
      ctx: this.ctx ? this.ctx.state : 'none',
      titlePlaying: !!this.title.el && !this.title.el.paused,
      titleWant: this.title.want,
      cryLoaded: !!this.buffers.cry,
      laughLoaded: !!this.buffers.laugh,
      cryDur: this.buffers.cry ? +this.buffers.cry.duration.toFixed(2) : null,
      laughDur: this.buffers.laugh ? +this.buffers.laugh.duration.toFixed(2) : null,
      cryActive: !!this.cryVoice,
      cryEndsAt: this.cryVoice ? +this.cryVoice.endsAt.toFixed(1) : null,
      laughActive: !!this.laughVoice,
      now: this.ctx ? +this.ctx.currentTime.toFixed(1) : null,
      cryLastAt: +this.cryLastAt.toFixed(1),
      laughLastAt: +this.laughLastAt.toFixed(1),
      paused: this.paused,
    }
  }

  makeNoise(type, seconds) {
    const ctx = this.ctx
    const len = Math.floor(ctx.sampleRate * seconds)
    const buf = ctx.createBuffer(1, len, ctx.sampleRate)
    const d = buf.getChannelData(0)
    if (type === 'brown') {
      let last = 0
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1
        last = (last + 0.02 * w) / 1.02
        d[i] = last * 3.2
      }
      // taper loop seam
      const fade = Math.min(2048, len >> 2)
      for (let i = 0; i < fade; i++) {
        const k = i / fade
        d[i] *= k
        d[len - 1 - i] *= k
      }
    } else {
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1
    }
    return buf
  }

  buildAmbience() {
    const ctx = this.ctx
    const n = this.nodes

    // Wind: brown noise through a low-pass, slowly breathing.
    const windSrc = ctx.createBufferSource()
    windSrc.buffer = this.buffers.brown
    windSrc.loop = true
    const windLP = ctx.createBiquadFilter()
    windLP.type = 'lowpass'
    windLP.frequency.value = 340
    windLP.Q.value = 0.4
    const windGain = ctx.createGain()
    windGain.gain.value = 0.0
    windSrc.connect(windLP).connect(windGain).connect(this.ambBus)
    windSrc.start()

    // Hollow howl: band-passed noise with a wandering centre frequency.
    const howlSrc = ctx.createBufferSource()
    howlSrc.buffer = this.buffers.brown
    howlSrc.loop = true
    const howlBP = ctx.createBiquadFilter()
    howlBP.type = 'bandpass'
    howlBP.frequency.value = 480
    howlBP.Q.value = 2.2
    const howlGain = ctx.createGain()
    howlGain.gain.value = 0.0
    howlSrc.connect(howlBP).connect(howlGain).connect(this.ambBus)
    howlSrc.start()

    // Sub drone: two detuned low sines.
    const droneGain = ctx.createGain()
    droneGain.gain.value = 0.0
    const droneLP = ctx.createBiquadFilter()
    droneLP.type = 'lowpass'
    droneLP.frequency.value = 130
    const oscA = ctx.createOscillator()
    oscA.type = 'sine'
    oscA.frequency.value = 43.5
    const oscB = ctx.createOscillator()
    oscB.type = 'triangle'
    oscB.frequency.value = 66.2
    const oscBg = ctx.createGain()
    oscBg.gain.value = 0.35
    oscA.connect(droneLP)
    oscB.connect(oscBg).connect(droneLP)
    droneLP.connect(droneGain).connect(this.ambBus)
    oscA.start()
    oscB.start()

    // Thin airy hiss for large rooms.
    const airSrc = ctx.createBufferSource()
    airSrc.buffer = this.buffers.white
    airSrc.loop = true
    const airHP = ctx.createBiquadFilter()
    airHP.type = 'highpass'
    airHP.frequency.value = 3200
    const airGain = ctx.createGain()
    airGain.gain.value = 0.0
    airSrc.connect(airHP).connect(airGain).connect(this.ambBus)
    airSrc.start()

    Object.assign(n, { windLP, windGain, howlBP, howlGain, droneGain, airGain })
  }

  start() {
    const ctx = this.ensure()
    if (!ctx) return
    this.stopTitleMusic(0.7)
    this.stopCry(false)
    this.stopLaugh(false)
    this.paused = false
    this.started = true
    this.heartT = ctx.currentTime + 1
    this.breathT = ctx.currentTime + 2
    this.dripT = ctx.currentTime + 3
    this.crackleT = ctx.currentTime + 1
    this.settleT = ctx.currentTime + 6
  }

  setVolumes(settings) {
    this.vol = {
      master: settings.master ?? 0.8,
      ambience: settings.ambience ?? 0.75,
      effects: settings.effects ?? 0.9,
    }
    if (!this.ready) return
    const t = this.ctx.currentTime
    this.master.gain.setTargetAtTime(this.paused ? this.vol.master * 0.35 : this.vol.master, t, 0.05)
    this.ambBus.gain.setTargetAtTime(this.vol.ambience * this.duck, t, 0.08)
    this.sfxBus.gain.setTargetAtTime(this.vol.effects, t, 0.05)
    if (this.title.el && !this.title.gain) this.title.el.volume = clamp(this.vol.master * this.vol.ambience, 0, 1)
  }

  setPaused(p) {
    this.paused = p
    if (!this.ready) return
    const t = this.ctx.currentTime
    this.master.gain.setTargetAtTime(p ? this.vol.master * 0.35 : this.vol.master, t, 0.08)
  }

  setDuck(d) {
    this.duck = d
    if (!this.ready) return
    this.ambBus.gain.setTargetAtTime(this.vol.ambience * this.duck, this.ctx.currentTime, 0.25)
  }

  get now() {
    return this.ctx ? this.ctx.currentTime : 0
  }

  // --- low level helpers ---------------------------------------------------
  panner(pan = 0) {
    const ctx = this.ctx
    if (ctx.createStereoPanner) {
      const p = ctx.createStereoPanner()
      p.pan.value = clamp(pan, -1, 1)
      return p
    }
    return ctx.createGain()
  }

  env(g, t, attack, peak, decay, floor = 0.0001) {
    g.gain.cancelScheduledValues(t)
    g.gain.setValueAtTime(Math.max(0.0001, floor), t)
    g.gain.linearRampToValueAtTime(Math.max(0.0001, peak), t + attack)
    g.gain.exponentialRampToValueAtTime(Math.max(0.0001, floor), t + attack + decay)
  }

  noise(pannerPan = 0, bus = null) {
    const ctx = this.ctx
    const src = ctx.createBufferSource()
    src.buffer = this.buffers.white
    src.loop = true
    src.loopStart = Math.random() * 2
    const p = this.panner(pannerPan)
    if (p.connect) {
      p.connect(bus || this.sfxBus)
    }
    return { src, p }
  }

  // --- one shots -----------------------------------------------------------
  footstep(surface = 'wood', vol = 1, pan = 0) {
    if (!this.ready || this.paused) return
    const ctx = this.ctx
    const t = this.now
    const { src, p } = this.noise(pan)
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.value = surface === 'stone' ? 520 : surface === 'stair' ? 240 : 170
    bp.Q.value = 0.9
    const g = ctx.createGain()
    src.connect(bp).connect(g).connect(p)
    const dur = surface === 'stone' ? 0.09 : 0.13
    this.env(g, t, 0.006, 0.5 * vol, dur)
    src.start(t)
    src.stop(t + dur + 0.05)

    const th = ctx.createOscillator()
    th.type = 'sine'
    th.frequency.setValueAtTime(78, t)
    th.frequency.exponentialRampToValueAtTime(46, t + 0.09)
    const tg = ctx.createGain()
    this.env(tg, t, 0.004, 0.38 * vol, 0.1)
    th.connect(tg).connect(p)
    th.start(t)
    th.stop(t + 0.2)
  }

  ghostStep(pan = 0, vol = 1) {
    if (!this.ready || this.paused) return
    const ctx = this.ctx
    const t = this.now
    const { src, p } = this.noise(pan)
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 160
    const g = ctx.createGain()
    src.connect(lp).connect(g).connect(p)
    this.env(g, t, 0.02, 0.6 * vol, 0.24)
    src.start(t)
    src.stop(t + 0.35)
    const th = ctx.createOscillator()
    th.type = 'sine'
    th.frequency.setValueAtTime(52, t)
    th.frequency.exponentialRampToValueAtTime(34, t + 0.22)
    const tg = ctx.createGain()
    this.env(tg, t, 0.015, 0.5 * vol, 0.26)
    th.connect(tg).connect(p)
    th.start(t)
    th.stop(t + 0.4)
  }

  creak(pan = 0, opts = {}) {
    if (!this.ready || this.paused) return
    const ctx = this.ctx
    const t = this.now
    const dur = opts.dur ?? 0.9
    const vol = (opts.vol ?? 0.6) * this.vol.effects
    const f0 = opts.f0 ?? 520
    const f1 = opts.f1 ?? 180
    const { src, p } = this.noise(pan)
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.Q.value = opts.q ?? 16
    bp.frequency.setValueAtTime(f0, t)
    bp.frequency.linearRampToValueAtTime(f1, t + dur)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.linearRampToValueAtTime(0.55 * vol, t + dur * 0.2)
    // tremolo makes the stick-slip creak
    const lfo = ctx.createOscillator()
    lfo.type = 'triangle'
    lfo.frequency.value = opts.rate ?? 11
    const lfoG = ctx.createGain()
    lfoG.gain.value = 0.32 * vol
    lfo.connect(lfoG).connect(g.gain)
    g.gain.linearRampToValueAtTime(0.0001, t + dur)
    src.connect(bp).connect(g).connect(p)
    src.start(t)
    lfo.start(t)
    src.stop(t + dur + 0.05)
    lfo.stop(t + dur + 0.05)
  }

  slam(pan = 0, vol = 0.9) {
    if (!this.ready || this.paused) return
    const ctx = this.ctx
    const t = this.now
    const { src, p } = this.noise(pan)
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.setValueAtTime(900, t)
    lp.frequency.exponentialRampToValueAtTime(180, t + 0.3)
    const g = ctx.createGain()
    src.connect(lp).connect(g).connect(p)
    this.env(g, t, 0.003, 0.9 * vol * this.vol.effects, 0.5)
    src.start(t)
    src.stop(t + 0.65)
    const th = ctx.createOscillator()
    th.type = 'sine'
    th.frequency.setValueAtTime(110, t)
    th.frequency.exponentialRampToValueAtTime(38, t + 0.32)
    const tg = ctx.createGain()
    this.env(tg, t, 0.004, 0.9 * vol * this.vol.effects, 0.45)
    th.connect(tg).connect(p)
    th.start(t)
    th.stop(t + 0.55)
  }

  whisper(pan = 0, dur = 2.2, vol = 0.5) {
    if (!this.ready || this.paused) return
    const ctx = this.ctx
    const t = this.now
    const { src, p } = this.noise(pan)
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.value = 1450
    bp.Q.value = 1.6
    const bp2 = ctx.createBiquadFilter()
    bp2.type = 'bandpass'
    bp2.frequency.value = 2700
    bp2.Q.value = 3.5
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, t)
    const syll = 6
    for (let i = 0; i < syll; i++) {
      const st = t + (dur / syll) * i
      g.gain.linearRampToValueAtTime((0.25 + Math.random() * 0.3) * vol * this.vol.effects, st + 0.07)
      g.gain.linearRampToValueAtTime(0.03 * vol, st + dur / syll - 0.03)
    }
    g.gain.linearRampToValueAtTime(0.0001, t + dur)
    const bpG = ctx.createGain()
    bpG.gain.value = 0.25
    const lfo = ctx.createOscillator()
    lfo.frequency.value = 4.5 + Math.random() * 2
    const lfoG = ctx.createGain()
    lfoG.gain.value = 700
    lfo.connect(lfoG).connect(bp.frequency)
    src.connect(bp).connect(g)
    src.connect(bp2).connect(bpG).connect(g)
    g.connect(p)
    src.start(t)
    lfo.start(t)
    src.stop(t + dur + 0.1)
    lfo.stop(t + dur + 0.1)
  }

  pickupPaper() {
    if (!this.ready || this.paused) return
    const ctx = this.ctx
    const t = this.now
    const { src, p } = this.noise(0)
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.value = 3400
    bp.Q.value = 0.8
    const g = ctx.createGain()
    src.connect(bp).connect(g).connect(p)
    this.env(g, t, 0.01, 0.35 * this.vol.effects, 0.16)
    src.start(t)
    src.stop(t + 0.25)
  }

  clink(base = 1900, vol = 0.5) {
    if (!this.ready || this.paused) return
    const ctx = this.ctx
    const t = this.now
    const p = this.panner(0)
    p.connect(this.sfxBus)
    ;[1, 1.47, 2.09].forEach((m, i) => {
      const o = ctx.createOscillator()
      o.type = 'triangle'
      o.frequency.value = base * m
      const g = ctx.createGain()
      this.env(g, t, 0.002, (vol * this.vol.effects) / (i + 1.4), 0.3 + i * 0.08)
      o.connect(g).connect(p)
      o.start(t)
      o.stop(t + 0.6)
    })
  }

  uiClick() {
    if (!this.ready) return
    const ctx = this.ctx
    const t = this.now
    const o = ctx.createOscillator()
    o.type = 'triangle'
    o.frequency.value = 720
    const g = ctx.createGain()
    this.env(g, t, 0.002, 0.06 * this.vol.master, 0.06)
    o.connect(g).connect(this.sfxBus)
    o.start(t)
    o.stop(t + 0.1)
  }

  flashlightClick(on = true) {
    if (!this.ready || this.paused) return
    const ctx = this.ctx
    const t = this.now
    const o = ctx.createOscillator()
    o.type = 'square'
    o.frequency.value = on ? 1450 : 980
    const g = ctx.createGain()
    this.env(g, t, 0.001, 0.08 * this.vol.effects, 0.03)
    o.connect(g).connect(this.sfxBus)
    o.start(t)
    o.stop(t + 0.06)
  }

  lightPop(pan = 0) {
    if (!this.ready || this.paused) return
    const ctx = this.ctx
    const t = this.now
    const { src, p } = this.noise(pan)
    const hp = ctx.createBiquadFilter()
    hp.type = 'highpass'
    hp.frequency.value = 1800
    const g = ctx.createGain()
    src.connect(hp).connect(g).connect(p)
    this.env(g, t, 0.001, 0.5 * this.vol.effects, 0.08)
    src.start(t)
    src.stop(t + 0.15)
    const o = ctx.createOscillator()
    o.type = 'sine'
    o.frequency.setValueAtTime(2400, t)
    o.frequency.exponentialRampToValueAtTime(900, t + 0.07)
    const og = ctx.createGain()
    this.env(og, t, 0.001, 0.2 * this.vol.effects, 0.09)
    o.connect(og).connect(p)
    o.start(t)
    o.stop(t + 0.15)
  }

  // --- spectral pistol & ghost defeat ---------------------------------------
  gunShot() {
    if (!this.ready || this.paused) return
    const ctx = this.ctx
    const t = this.now
    // crack of the shot: bright noise snap + low thump + spectral ringing tail
    const { src, p } = this.noise(0)
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.setValueAtTime(2400, t)
    bp.frequency.exponentialRampToValueAtTime(380, t + 0.16)
    bp.Q.value = 0.7
    const ng = ctx.createGain()
    src.connect(bp).connect(ng).connect(p)
    this.env(ng, t, 0.002, 0.95 * this.vol.effects, 0.2)
    src.start(t)
    src.stop(t + 0.3)

    const thump = ctx.createOscillator()
    thump.type = 'sine'
    thump.frequency.setValueAtTime(160, t)
    thump.frequency.exponentialRampToValueAtTime(44, t + 0.16)
    const tg = ctx.createGain()
    this.env(tg, t, 0.002, 0.8 * this.vol.effects, 0.22)
    thump.connect(tg).connect(this.sfxBus)
    thump.start(t)
    thump.stop(t + 0.3)

    ;[880, 1320, 1980].forEach((f, i) => {
      const o = ctx.createOscillator()
      o.type = 'sine'
      o.frequency.setValueAtTime(f, t)
      o.frequency.exponentialRampToValueAtTime(f * 0.72, t + 0.42)
      const g = ctx.createGain()
      this.env(g, t, 0.004, (0.16 * this.vol.effects) / (i + 1), 0.42 + i * 0.08)
      o.connect(g).connect(this.sfxBus)
      o.start(t)
      o.stop(t + 0.7)
    })
  }

  gunEmpty() {
    if (!this.ready) return
    const ctx = this.ctx
    const t = this.now
    const o = ctx.createOscillator()
    o.type = 'square'
    o.frequency.setValueAtTime(1500, t)
    o.frequency.exponentialRampToValueAtTime(700, t + 0.03)
    const g = ctx.createGain()
    this.env(g, t, 0.001, 0.14 * this.vol.effects, 0.05)
    o.connect(g).connect(this.sfxBus)
    o.start(t)
    o.stop(t + 0.08)
  }

  gunHit() {
    if (!this.ready || this.paused) return
    const ctx = this.ctx
    const t = this.now
    ;[523, 784, 1175, 1568].forEach((f, i) => {
      const o = ctx.createOscillator()
      o.type = 'triangle'
      o.frequency.setValueAtTime(f * 1.02, t)
      o.frequency.exponentialRampToValueAtTime(f * 0.66, t + 0.5)
      const g = ctx.createGain()
      this.env(g, t, 0.004, (0.3 * this.vol.effects) / (i + 1.2), 0.55)
      o.connect(g).connect(this.sfxBus)
      o.start(t)
      o.stop(t + 0.8)
    })
    const { src, p } = this.noise(0)
    const hp = ctx.createBiquadFilter()
    hp.type = 'highpass'
    hp.frequency.value = 2200
    const ng = ctx.createGain()
    src.connect(hp).connect(ng).connect(p)
    this.env(ng, t, 0.002, 0.4 * this.vol.effects, 0.16)
    src.start(t)
    src.stop(t + 0.25)
  }

  gunWard() {
    // A shot that struck the ghost while she was not caught in the light.
    if (!this.ready || this.paused) return
    const ctx = this.ctx
    const t = this.now
    const o = ctx.createOscillator()
    o.type = 'sawtooth'
    o.frequency.setValueAtTime(240, t)
    o.frequency.exponentialRampToValueAtTime(120, t + 0.18)
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 700
    const g = ctx.createGain()
    this.env(g, t, 0.003, 0.38 * this.vol.effects, 0.2)
    o.connect(lp).connect(g).connect(this.sfxBus)
    o.start(t)
    o.stop(t + 0.32)
    const { src, p } = this.noise(0)
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.value = 520
    bp.Q.value = 2
    const ng = ctx.createGain()
    src.connect(bp).connect(ng).connect(p)
    this.env(ng, t, 0.004, 0.3 * this.vol.effects, 0.18)
    src.start(t)
    src.stop(t + 0.28)
  }

  gunPickup() {
    if (!this.ready) return
    this.gunEmpty()
    this.clink(1240, 0.35)
    this.clink(1860, 0.2)
  }

  gunReload() {
    if (!this.ready || this.paused) return
    const ctx = this.ctx
    const t = this.now
    // Cylinder unlatch click
    const click = ctx.createOscillator()
    click.type = 'square'
    click.frequency.setValueAtTime(1120, t)
    click.frequency.exponentialRampToValueAtTime(540, t + 0.04)
    const cg = ctx.createGain()
    this.env(cg, t, 0.001, 0.14 * this.vol.effects, 0.05)
    click.connect(cg).connect(this.sfxBus)
    click.start(t)
    click.stop(t + 0.08)

    // Rising spectral chamber recharge hum
    const hum = ctx.createOscillator()
    hum.type = 'triangle'
    hum.frequency.setValueAtTime(220, t + 0.08)
    hum.frequency.exponentialRampToValueAtTime(660, t + 1.15)
    const hg = ctx.createGain()
    hg.gain.setValueAtTime(0.0001, t + 0.08)
    hg.gain.linearRampToValueAtTime(0.11 * this.vol.effects, t + 0.95)
    hg.gain.exponentialRampToValueAtTime(0.0001, t + 1.24)
    hum.connect(hg).connect(this.sfxBus)
    hum.start(t + 0.08)
    hum.stop(t + 1.28)
  }

  gunReloadComplete() {
    if (!this.ready || this.paused) return
    const ctx = this.ctx
    const t = this.now
    // Cylinder snap shut + soft spectral chime
    const snap = ctx.createOscillator()
    snap.type = 'square'
    snap.frequency.setValueAtTime(920, t)
    snap.frequency.exponentialRampToValueAtTime(1680, t + 0.03)
    const sg = ctx.createGain()
    this.env(sg, t, 0.001, 0.16 * this.vol.effects, 0.055)
    snap.connect(sg).connect(this.sfxBus)
    snap.start(t)
    snap.stop(t + 0.08)

    ;[880, 1320].forEach((f, i) => {
      const o = ctx.createOscillator()
      o.type = 'sine'
      o.frequency.value = f
      const g = ctx.createGain()
      this.env(g, t + i * 0.04, 0.003, (0.12 * this.vol.effects) / (i + 1), 0.24)
      o.connect(g).connect(this.sfxBus)
      o.start(t + i * 0.04)
      o.stop(t + i * 0.04 + 0.3)
    })
  }

  ghostHurt() {
    if (!this.ready || this.paused) return
    const ctx = this.ctx
    const t = this.now
    const o = ctx.createOscillator()
    o.type = 'sawtooth'
    o.frequency.setValueAtTime(420, t)
    o.frequency.exponentialRampToValueAtTime(1100, t + 0.12)
    o.frequency.exponentialRampToValueAtTime(180, t + 0.9)
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.value = 760
    bp.Q.value = 1.4
    const g = ctx.createGain()
    this.env(g, t, 0.01, 0.42 * this.vol.effects, 0.95)
    o.connect(bp).connect(g).connect(this.sfxBus)
    o.start(t)
    o.stop(t + 1.1)
    this.whisper(0.2, 1.2, 0.6)
  }

  ghostDissolve() {
    if (!this.ready) return
    const ctx = this.ctx
    const t = this.now
    const { src, p } = this.noise(0)
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.setValueAtTime(1800, t)
    bp.frequency.exponentialRampToValueAtTime(260, t + 2.3)
    bp.Q.value = 0.8
    const g = ctx.createGain()
    src.connect(bp).connect(g).connect(p)
    this.env(g, t, 0.2, 0.6 * this.vol.effects, 2.2)
    src.start(t)
    src.stop(t + 2.7)
    ;[660, 440, 330, 220].forEach((f, i) => {
      const o = ctx.createOscillator()
      o.type = 'sine'
      o.frequency.setValueAtTime(f, t + i * 0.18)
      o.frequency.exponentialRampToValueAtTime(f * 0.55, t + i * 0.18 + 1.6)
      const og = ctx.createGain()
      this.env(og, t + i * 0.18, 0.08, (0.24 * this.vol.effects) / (i + 1.5), 1.7)
      o.connect(og).connect(this.sfxBus)
      o.start(t + i * 0.18)
      o.stop(t + i * 0.18 + 2.1)
    })
  }

  stopAttackSounds() {
    this.stopCry(true)
    this.stopLaugh(true)
  }

  jumpscare(reduced = false) {
    if (!this.ready) return
    const ctx = this.ctx
    const t = this.now
    if (reduced) {
      const o = ctx.createOscillator()
      o.type = 'sine'
      o.frequency.setValueAtTime(72, t)
      o.frequency.exponentialRampToValueAtTime(28, t + 0.8)
      const g = ctx.createGain()
      this.env(g, t, 0.01, 0.9 * this.vol.effects, 0.9)
      o.connect(g).connect(this.sfxBus)
      o.start(t)
      o.stop(t + 1.1)
      return
    }
    const p = this.panner(0)
    p.connect(this.sfxBus)
    // screaming noise sweep
    const src = ctx.createBufferSource()
    src.buffer = this.buffers.white
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.Q.value = 1.2
    bp.frequency.setValueAtTime(500, t)
    bp.frequency.exponentialRampToValueAtTime(3800, t + 0.12)
    bp.frequency.exponentialRampToValueAtTime(1400, t + 0.9)
    const g = ctx.createGain()
    src.connect(bp).connect(g).connect(p)
    this.env(g, t, 0.004, 0.85 * this.vol.effects, 1.0)
    src.start(t)
    src.stop(t + 1.25)
    // dissonant saw cluster
    ;[156, 233, 311, 466].forEach((f, i) => {
      const o = ctx.createOscillator()
      o.type = 'sawtooth'
      o.frequency.setValueAtTime(f * 1.6, t)
      o.frequency.exponentialRampToValueAtTime(f * 0.55, t + 0.85)
      const vib = ctx.createOscillator()
      vib.frequency.value = 17
      const vg = ctx.createGain()
      vg.gain.value = f * 0.08
      vib.connect(vg).connect(o.frequency)
      const og = ctx.createGain()
      const lp = ctx.createBiquadFilter()
      lp.type = 'lowpass'
      lp.frequency.value = 2400
      this.env(og, t, 0.006, (0.28 * this.vol.effects) / (i * 0.5 + 1), 0.95)
      o.connect(lp).connect(og).connect(p)
      o.start(t)
      vib.start(t)
      o.stop(t + 1.2)
      vib.stop(t + 1.2)
    })
    // sub impact
    const th = ctx.createOscillator()
    th.type = 'sine'
    th.frequency.setValueAtTime(120, t)
    th.frequency.exponentialRampToValueAtTime(30, t + 0.5)
    const tg = ctx.createGain()
    this.env(tg, t, 0.003, 0.9 * this.vol.effects, 0.6)
    th.connect(tg).connect(p)
    th.start(t)
    th.stop(t + 0.75)
  }

  // --- continuous update ----------------------------------------------------
  update(dt, info = {}) {
    if (!this.ready || !this.ctx) return
    const ctx = this.ctx
    if (ctx.state !== 'running') return
    const t = ctx.currentTime
    this.time += dt
    this.fear = info.fear ?? this.fear
    this.room = info.room || this.room
    const n = this.nodes
    const paused = this.paused
    const inBase = this.room === 'basement' || this.room === 'hidden'
    const inStairs = this.room === 'landing' || this.room === 'stairUp'

    if (n.windGain) {
      if (paused) {
        n.windGain.gain.setTargetAtTime(0.0, t, 0.2)
        n.howlGain.gain.setTargetAtTime(0.0, t, 0.2)
        n.droneGain.gain.setTargetAtTime(0.0, t, 0.2)
        n.airGain.gain.setTargetAtTime(0.0, t, 0.2)
      } else {
        const tt = this.time
        const gust = 0.5 + 0.5 * Math.sin(tt * 0.17) * Math.sin(tt * 0.063 + 1.3)
        const hallBoost = this.room === 'hall' ? 1.25 : this.room === 'bedroom' ? 0.7 : 0.85
        n.windGain.gain.setTargetAtTime((0.16 + gust * 0.26) * hallBoost, t, 0.3)
        n.windLP.frequency.setTargetAtTime(260 + gust * 260, t, 0.4)
        n.howlGain.gain.setTargetAtTime((0.02 + 0.08 * gust * gust) * hallBoost, t, 0.4)
        n.howlBP.frequency.setTargetAtTime(420 + Math.sin(tt * 0.11) * 130, t, 0.5)
        n.droneGain.gain.setTargetAtTime(inBase ? 0.13 + this.fear * 0.1 : 0.045 + this.fear * 0.05, t, 0.6)
        n.airGain.gain.setTargetAtTime(inBase ? 0.004 : 0.008 + this.fear * 0.006, t, 0.6)
      }
    }
    if (paused) return

    // Heartbeat — low and close, quickening as fear or the ghost closes in.
    const fear = this.fear
    const prox = info.ghostDist != null ? clamp(1 - info.ghostDist / 6.5, 0, 1) : 0
    const pulse = Math.max(fear, prox * 0.9)
    if (info.alive !== false && pulse > 0.14) {
      if (this.heartT < t) {
        const bpm = 52 + pulse * 84
        this.heartT = t + 60 / bpm
        const v = clamp(0.15 + pulse * 0.58, 0, 0.82) * this.vol.effects
        this.thump(t, 58, v)
        this.thump(t + 0.13 + (1 - pulse) * 0.05, 48, v * 0.72)
      }
    } else if (this.heartT < t) {
      this.heartT = t + 0.5
    }

    if (this.cryVoice && t > this.cryVoice.endsAt + 0.1) this.cryVoice = null

    // Breathing when frightened
    if (info.alive !== false && fear > 0.4 && this.breathT < t) {
      const interval = 3.6 - fear * 1.5
      this.breathT = t + interval
      this.breath(t, 1.1 + (1 - fear) * 0.5, (fear - 0.3) * 0.3 * this.vol.effects)
    }

    // Room one-shots
    const pan = info.roomPan ?? 0
    if (inBase && this.dripT < t) {
      this.dripT = t + 2.2 + Math.random() * 4.5
      this.drip(t, (Math.random() * 2 - 1) * 0.8, 0.12 + Math.random() * 0.1)
    }
    if (this.room === 'living' && this.crackleT < t) {
      this.crackleT = t + 0.35 + Math.random() * 1.4
      this.crackle(t, pan)
    }
    if (this.settleT < t) {
      this.settleT = t + 9 + Math.random() * 16
      this.creak((Math.random() * 2 - 1) * 0.9, { dur: 0.5 + Math.random() * 0.8, vol: 0.12 + Math.random() * 0.15, f0: 300 + Math.random() * 300, f1: 140 + Math.random() * 120, rate: 6 + Math.random() * 8 })
    }
    if (inStairs && Math.random() < dt * 0.25) {
      this.creak(pan, { dur: 0.45, vol: 0.16, f0: 380, f1: 200 })
    }
  }

  thump(t, f, vol) {
    const ctx = this.ctx
    const o = ctx.createOscillator()
    o.type = 'sine'
    o.frequency.setValueAtTime(f * 1.5, t)
    o.frequency.exponentialRampToValueAtTime(f * 0.7, t + 0.12)
    const g = ctx.createGain()
    this.env(g, t, 0.012, vol, 0.16)
    o.connect(g).connect(this.bodyBus)
    o.start(t)
    o.stop(t + 0.22)
  }

  breath(t, dur, vol) {
    const ctx = this.ctx
    if (vol <= 0.01) return
    const src = ctx.createBufferSource()
    src.buffer = this.buffers.white
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.value = 700
    bp.Q.value = 0.7
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.linearRampToValueAtTime(vol, t + dur * 0.4)
    g.gain.linearRampToValueAtTime(0.0001, t + dur)
    src.connect(bp).connect(g).connect(this.bodyBus)
    src.start(t)
    src.stop(t + dur + 0.05)
  }

  drip(t, pan, vol) {
    const ctx = this.ctx
    const p = this.panner(pan)
    p.connect(this.ambBus)
    const o = ctx.createOscillator()
    o.type = 'sine'
    o.frequency.setValueAtTime(1250 + Math.random() * 500, t)
    o.frequency.exponentialRampToValueAtTime(420, t + 0.09)
    const g = ctx.createGain()
    this.env(g, t, 0.002, vol, 0.14)
    o.connect(g).connect(p)
    o.start(t)
    o.stop(t + 0.2)
  }

  crackle(t, pan = 0.6) {
    const ctx = this.ctx
    const { src, p } = this.noise(pan, this.ambBus)
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.value = 1500 + Math.random() * 1800
    bp.Q.value = 1.1
    const g = ctx.createGain()
    src.connect(bp).connect(g).connect(p)
    this.env(g, t, 0.002, 0.05 + Math.random() * 0.06, 0.03 + Math.random() * 0.05)
    src.start(t)
    src.stop(t + 0.12)
  }

  // --- NIGHTMARE MODE AUDIO SUITE -------------------------------------------
  // Isolated Nightmare-only sounds using positional 3D AudioPanner + licensed
  // recordings with pitch/distortion layering. Normal Mode calls are untouched.

  playNightmareHeartbeat(vol = 0.5, bpm = 90) {
    if (!this.ready || this.paused || !this.ctx) return
    const ctx = this.ctx
    const t = ctx.currentTime
    const v = clamp(vol, 0, 1) * this.vol.effects
    // Lub (lower primary thump)
    this.thump(t, 52 + (bpm - 60) * 0.12, v)
    // Dub (tighter secondary thump scaled to BPM spacing)
    const gap = clamp(0.24 - (bpm - 60) * 0.00095, 0.12, 0.24)
    this.thump(t + gap, 44 + (bpm - 60) * 0.09, v * 0.72)
  }

  nightmareScream(x, y, z, vol = 0.85) {
    if (!this.ready || this.paused || !this.ctx) return
    const ctx = this.ctx
    const t = ctx.currentTime
    const voice = this.spatialVoice(x, y, z, {
      muffle: 0.05,
      refDistance: 2.2,
      rolloff: 1.15,
      maxDistance: 36,
      bus: this.sfxBus,
    })
    const v = clamp(vol, 0, 1.2)
    // Layered dissonant screaming oscillators
    ;[520, 740, 1085, 1620].forEach((f, i) => {
      const o = ctx.createOscillator()
      o.type = i % 2 === 0 ? 'sawtooth' : 'triangle'
      o.frequency.setValueAtTime(f * 0.8, t)
      o.frequency.exponentialRampToValueAtTime(f * 1.42, t + 0.18)
      o.frequency.exponentialRampToValueAtTime(f * 0.56, t + 1.35)
      const bp = ctx.createBiquadFilter()
      bp.type = 'bandpass'
      bp.frequency.setValueAtTime(1400, t)
      bp.frequency.exponentialRampToValueAtTime(3200, t + 0.22)
      bp.frequency.exponentialRampToValueAtTime(880, t + 1.35)
      bp.Q.value = 1.6
      const og = ctx.createGain()
      this.env(og, t, 0.025, (0.28 * v) / (i + 1), 1.35)
      o.connect(bp).connect(og).connect(voice.input)
      o.start(t)
      o.stop(t + 1.48)
    })
    const src = ctx.createBufferSource()
    src.buffer = this.buffers.white
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.setValueAtTime(2200, t)
    bp.frequency.exponentialRampToValueAtTime(900, t + 1.25)
    bp.Q.value = 1.1
    const ng = ctx.createGain()
    this.env(ng, t, 0.03, 0.42 * v, 1.25)
    src.connect(bp).connect(ng).connect(voice.input)
    src.start(t)
    src.stop(t + 1.4)
    voice.gain.gain.setValueAtTime(1, t)
  }

  nightmareLaugh(x, z, opts = {}) {
    if (!this.ready || this.paused || !this.ctx) return false
    const ctx = this.ctx
    const buf = this.buffers.laugh
    if (!buf) return false
    const t = ctx.currentTime
    if (!opts.force && t - this.laughLastAt < 18) return false
    const full = buf.duration - 0.08
    const dur = Math.min(full, opts.dur ?? 3.6)
    const offset = Math.random() * Math.max(0, full - dur)
    const voice = this.spatialVoice(x, opts.y ?? 1.75, z, {
      muffle: opts.muffle ?? 0.1,
      refDistance: 2.0,
      rolloff: 1.25,
      maxDistance: 32,
      bus: this.sfxBus,
    })
    const src = ctx.createBufferSource()
    src.buffer = buf
    // Lower, distorted, unsettling pitch for Nightmare Ghost
    src.playbackRate.value = 0.74 + Math.random() * 0.1
    const vol = clamp((opts.vol ?? 0.72) * voice.muffleMul, 0, 1.25)
    const g = voice.gain.gain
    g.setValueAtTime(0.0001, t)
    g.linearRampToValueAtTime(vol, t + 0.55)
    g.setValueAtTime(vol, t + Math.max(0.7, dur - 0.7))
    g.linearRampToValueAtTime(0.0001, t + dur)
    src.connect(voice.input)
    src.start(t, offset, dur)
    this.laughLastAt = t
    this.laughVoice = { src, voice }
    src.onended = () => {
      if (this.laughVoice && this.laughVoice.src === src) this.laughVoice = null
    }
    return true
  }

  nightmareCry(x, z, opts = {}) {
    if (!this.ready || this.paused || !this.ctx) return false
    const ctx = this.ctx
    const buf = this.buffers.cry
    if (!buf || this.cryVoice) return false
    const t = ctx.currentTime
    if (!opts.force && t - this.cryLastAt < 20) return false
    const full = buf.duration - 0.2
    const dur = Math.min(full, opts.dur ?? 9.5)
    const offset = Math.random() * Math.max(0, full - dur)
    const voice = this.spatialVoice(x, opts.y ?? 1.4, z, {
      muffle: opts.muffle ?? 0.25,
      refDistance: 2.2,
      rolloff: 1.15,
      maxDistance: 38,
      bus: this.ambBus,
    })
    const src = ctx.createBufferSource()
    src.buffer = buf
    src.playbackRate.value = 0.78 + Math.random() * 0.08
    const vol = clamp((opts.vol ?? 0.95) * voice.muffleMul, 0, 1.35)
    const g = voice.gain.gain
    g.setValueAtTime(0.0001, t)
    g.linearRampToValueAtTime(vol, t + 1.0)
    g.setValueAtTime(vol, t + Math.max(1.2, dur - 1.3))
    g.linearRampToValueAtTime(0.0001, t + dur)
    src.connect(voice.input)
    src.start(t, offset, dur)
    this.cryLastAt = t
    this.cryVoice = { src, voice, endsAt: t + dur }
    src.onended = () => {
      if (this.cryVoice && this.cryVoice.src === src) this.cryVoice = null
    }
    return true
  }

  nightmareWhisper(pan = 0, dur = 2.4, vol = 0.6, reversed = false) {
    if (!this.ready || this.paused || !this.ctx) return
    const ctx = this.ctx
    const t = this.now
    const { src, p } = this.noise(pan)
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.value = reversed ? 980 : 620
    bp.Q.value = 2.2
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, t)
    if (reversed) {
      // Reversed-envelope demonic swell cutting off abruptly
      g.gain.exponentialRampToValueAtTime(Math.max(0.001, vol * 0.85 * this.vol.effects), t + dur * 0.88)
      g.gain.linearRampToValueAtTime(0.0001, t + dur)
    } else {
      const syll = 5
      for (let i = 0; i < syll; i++) {
        const st = t + (dur / syll) * i
        g.gain.linearRampToValueAtTime((0.3 + Math.random() * 0.35) * vol * this.vol.effects, st + 0.09)
        g.gain.linearRampToValueAtTime(0.04 * vol, st + dur / syll - 0.04)
      }
      g.gain.linearRampToValueAtTime(0.0001, t + dur)
    }
    const growl = ctx.createOscillator()
    growl.type = 'sawtooth'
    growl.frequency.value = reversed ? 92 : 68
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 260
    const gg = ctx.createGain()
    this.env(gg, t, reversed ? dur * 0.7 : 0.18, 0.22 * vol * this.vol.effects, reversed ? dur * 0.3 : dur - 0.18)
    src.connect(bp).connect(g).connect(p)
    growl.connect(lp).connect(gg).connect(p)
    src.start(t)
    growl.start(t)
    src.stop(t + dur + 0.1)
    growl.stop(t + dur + 0.1)
  }

  nightmareGrowl(x, y, z, vol = 0.75) {
    if (!this.ready || this.paused || !this.ctx) return
    const ctx = this.ctx
    const t = ctx.currentTime
    const voice = this.spatialVoice(x, y, z, {
      muffle: 0.15,
      refDistance: 2.0,
      rolloff: 1.3,
      maxDistance: 28,
      bus: this.sfxBus,
    })
    const o = ctx.createOscillator()
    o.type = 'sawtooth'
    o.frequency.setValueAtTime(64, t)
    o.frequency.linearRampToValueAtTime(48, t + 1.1)
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 220
    const lfo = ctx.createOscillator()
    lfo.frequency.value = 18
    const lfoG = ctx.createGain()
    lfoG.gain.value = 16
    lfo.connect(lfoG).connect(o.frequency)
    const g = ctx.createGain()
    this.env(g, t, 0.14, 0.52 * vol, 1.05)
    o.connect(lp).connect(g).connect(voice.input)
    o.start(t)
    lfo.start(t)
    o.stop(t + 1.3)
    lfo.stop(t + 1.3)
    voice.gain.gain.setValueAtTime(1, t)
  }

  nightmareBreathing(pan = 0, vol = 0.45) {
    if (!this.ready || this.paused || !this.ctx) return
    const t = this.now
    this.breath(t, 1.25, vol * this.vol.effects)
    this.breath(t + 1.45, 0.9, vol * 0.75 * this.vol.effects)
  }

  nightmareHeavyStep(pan = 0, vol = 1) {
    if (!this.ready || this.paused || !this.ctx) return
    const ctx = this.ctx
    const t = this.now
    const { src, p } = this.noise(pan)
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 135
    const g = ctx.createGain()
    src.connect(lp).connect(g).connect(p)
    this.env(g, t, 0.01, 0.85 * vol * this.vol.effects, 0.24)
    src.start(t)
    src.stop(t + 0.34)
    const th = ctx.createOscillator()
    th.type = 'sine'
    th.frequency.setValueAtTime(64, t)
    th.frequency.exponentialRampToValueAtTime(28, t + 0.2)
    const tg = ctx.createGain()
    this.env(tg, t, 0.008, 0.75 * vol * this.vol.effects, 0.24)
    th.connect(tg).connect(p)
    th.start(t)
    th.stop(t + 0.32)
  }

  nightmareAttack() {
    if (!this.ready || !this.ctx) return
    this.jumpscare(false)
    const t = this.now
    this.thump(t, 44, 0.95 * this.vol.effects)
  }

  nightmareHit() {
    if (!this.ready || this.paused || !this.ctx) return
    const ctx = this.ctx
    const t = this.now
    // Sharp metallic-spectral crack + anguished descending shriek
    ;[392, 622, 932, 1396].forEach((f, i) => {
      const o = ctx.createOscillator()
      o.type = 'sawtooth'
      o.frequency.setValueAtTime(f * 1.15, t)
      o.frequency.exponentialRampToValueAtTime(f * 0.45, t + 0.55)
      const bp = ctx.createBiquadFilter()
      bp.type = 'bandpass'
      bp.frequency.value = 920
      const g = ctx.createGain()
      this.env(g, t, 0.005, (0.28 * this.vol.effects) / (i + 1.1), 0.58)
      o.connect(bp).connect(g).connect(this.sfxBus)
      o.start(t)
      o.stop(t + 0.65)
    })
    this.thump(t, 82, 0.72 * this.vol.effects)
  }

  nightmareDeath() {
    if (!this.ready || !this.ctx) return
    const ctx = this.ctx
    const t = this.now
    this.stopAttackSounds()
    // Massive terrifying final scream + shattering red dissipation
    ;[196, 293, 415, 622, 932].forEach((f, i) => {
      const o = ctx.createOscillator()
      o.type = i % 2 === 0 ? 'sawtooth' : 'triangle'
      o.frequency.setValueAtTime(f * 1.65, t)
      o.frequency.exponentialRampToValueAtTime(f * 0.28, t + 2.4)
      const lp = ctx.createBiquadFilter()
      lp.type = 'lowpass'
      lp.frequency.setValueAtTime(3400, t)
      lp.frequency.exponentialRampToValueAtTime(220, t + 2.4)
      const g = ctx.createGain()
      this.env(g, t, 0.04, (0.34 * this.vol.effects) / (i * 0.45 + 1), 2.55)
      o.connect(lp).connect(g).connect(this.sfxBus)
      o.start(t)
      o.stop(t + 2.7)
    })
    const { src, p } = this.noise(0)
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.setValueAtTime(2600, t)
    bp.frequency.exponentialRampToValueAtTime(140, t + 2.6)
    const ng = ctx.createGain()
    this.env(ng, t, 0.08, 0.78 * this.vol.effects, 2.5)
    src.connect(bp).connect(ng).connect(p)
    src.start(t)
    src.stop(t + 2.75)
  }
}

export const audio = new AudioEngine()
