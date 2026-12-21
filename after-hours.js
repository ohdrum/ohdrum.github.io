// After Hours. Render 32 bars of 128 bpm industrial techno once, off the UI thread.
// All voices, including the percussion, are synthesized from oscillators and noise.
const rate = 24000
const beat = 60 / 128
const step = beat / 4
const frames = 32 * 4 * beat * rate
const stereo = () => [new Float32Array(frames), new Float32Array(frames)]
const [left, right] = stereo()
const [sendL, sendR] = stereo()
const { sin, exp, min, sqrt, tanh, PI } = Math
const tau = PI * 2
const pitch = key => tau * 440 * 2 ** ((key - 69) / 12)
let seed = 31
function noise() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
  return seed / 2147483648 - 1
}

function voice(start, duration, pan, send, sample) {
  const l = sqrt(1 - pan), r = sqrt(1 + pan)
  let frame = Math.round(start * rate)
  for (let i = 0; i < rate * duration; i++, frame++) {
    if (frame === frames) frame = 0
    const v = sample(i / rate)
    left[frame] += v * l
    right[frame] += v * r
    sendL[frame] += v * l * send
    sendR[frame] += v * r * send
  }
}

function hat(start, decay, gain, pan) {
  let low = 0, prev = 0
  voice(start, .35, pan, .13, t => {
    const n = noise()
    low += .67 * (n - low)
    const high = n - low
    const out = high - .45 * prev
    prev = high
    return out * gain * exp(-t * decay) * min(1, t * 1100)
  })
}

// A steel impact with inharmonic partials. Short hits answer the long ones.
function strike(at, weight, pitchRatio, pan) {
  const w = tau * 181 * pitchRatio
  voice(at, .56, pan, .72, t => {
    const p = w * t
    const attack = noise() * exp(-t * 210)
    const ring = sin(p + 3.2 * exp(-t*40) * sin(p*2.71))
      + .53 * sin(p*2.37) + .29 * sin(p*4.86) + .12 * sin(p*7.31)
    return weight * min(1, t*1800) * (attack + ring * exp(-t*13))
  })
}

// Stay on a low F, with occasional half-step tension in the overtones.
const root = pitch(29)
for (let bar = 0; bar < 32; bar++) {
  const start = bar * 4 * beat
  const breakBar = bar % 16 === 15
  const density = bar % 8

  // A pair of detuned motors swells under each four-bar phrase.
  if (bar % 4 === 0) {
    for (const side of [-1, 1]) {
      const w = root * 2 + side * 1.8
      const scrape = bar % 8 === 4 ? pitch(42) : root * 2.013
      const length = 20 * beat
      voice(start, length, side * .53, .42, t => {
        const swell = sin(PI * t / length) ** 2
        const pressure = .45 + .3 * sin(t * 1.7)
        const tone = sin(w*t + pressure*sin(w*t*2.03)) + .39 * sin(scrape*t)
        return .057 * swell * tanh(1.7 * tone)
      })
    }
  }

  // Syncopated, overdriven pulses. The second half opens up the filter.
  const accents = bar % 2 ? [2, 5, 7, 10, 13] : [2, 3, 6, 9, 11, 14]
  for (const n of accents) {
    if (breakBar && n > 7) continue
    const at = start + step * n + (n % 2 ? .006 : 0)
    const w = n === 13 && density === 7 ? pitch(30) : root
    const length = n % 4 === 2 ? .17 : .105
    const grit = (bar >= 16 ? 1.55 : .8) + .3 * noise()
    voice(at, length, 0, .08, t => {
      const p = w*t
      const rasp = sin(2*p + grit*exp(-t*20)*sin(3*p))
      const tone = 1.2*sin(p) + .68*rasp + .2*sin(4*p)
      const env = min(1, t*260, (length-t)*70) * exp(-t*8)
      return .18 * env * tanh(1.65 * tone)
    })
  }

  strike(start + (bar % 2 ? 3 : 7) * step, .081, 1, -.21)
  if (density >= 2) strike(start + 10 * step, .049, 1.48, .3)
  if (density >= 4) strike(start + 15 * step, .055, .71, .12)
  if (breakBar) strike(start + 8 * step, .13, .5, 0)

  for (let b = 0; b < 4; b++) {
    if (breakBar && b >= 2) break
    const at = start + b * beat
    hat(at + 2*step, density < 2 ? 37 : 19, .095 + .012*noise(), .16)
    if (density >= 2) hat(at + 3*step + .006, 64, .053, -.33)
    if (bar >= 16 || density >= 6) hat(at + step + .006, 74, .034, .39)
    // A clipped blast of filtered noise behind the backbeat.
    if (b % 2 && bar % 8 !== 0) {
      let high = 0, low = 0
      voice(at + .004, .25, -.1, .34, t => {
        high += .47 * (noise() - high)
        low += .13 * (high - low)
        return .16 * (high - low) * (exp(-t*22) + exp(-(t % .009)*260 - t*52))
      })
    }
  }
}

// Ping-pong delay followed by six short damped echoes. Warm up each delay
// before mixing so that the tail carries over the loop boundary.
const taps = Math.round(.75 * beat * rate)
for (let k = -frames; k < frames; k++) {
  const i = k < 0 ? k + frames : k
  const j = (i + frames - taps) % frames
  const l = sendL[j], r = sendR[j]
  if (k >= 0) {
    left[i] += .32 * r
    right[i] += .32 * l
  } else {
    sendL[i] += .45 * r
    sendR[i] += .45 * l
  }
}
for (const [channel, send, offset] of [[left, sendL, 0], [right, sendR, 43]]) {
  for (const delay of [773, 877, 1019, 1087, 1163, 1277]) {
    const comb = new Float32Array(delay + offset)
    let low = 0
    for (let k = -rate * 3; k < frames; k++) {
      const j = (k + rate * 3) % comb.length
      low += .68 * (comb[j] - low)
      comb[j] = send[k < 0 ? k + frames : k] + low * .85
      if (k >= 0) channel[k] += low * .095
    }
  }
}

// Pitch-drop kick driving a low, distorted tail. Delayed copies of the
// body fill the space between beats without muddying the initial transient.
const period = rate * beat
const drum = new Float32Array(period)
const rumble = new Float32Array(period)
for (let i = 0; i < period; i++) {
  const t = i / rate
  const phase = root*t + tau*(2.55*(1-exp(-t*42)) + .52*(1-exp(-t*340)))
  const body = tanh(2.4*sin(phase) + .38*sin(2*phase))
  const click = .32*noise()*exp(-t*245)
  const envelope = min(1, t*1700, (beat-t)*80)
  drum[i] = envelope * (.56*body*exp(-t*8.6) + click)
}
let bass = 0
const echo = (i, seconds) => drum[(i + period - Math.round(seconds * rate)) % period]
for (let i = 0; i < period; i++) {
  const t = i / rate
  const tail = echo(i, .080125) + .73 * echo(i, .202875) + .54 * echo(i, .32321)
  bass += .036 * (tail - bass)
  rumble[i] = .21 * tanh(3.2*bass) * min(1, t*8, (beat-t)*18)
}
for (let i = 0; i < frames; i++) {
  const j = i % period
  const drop = Math.floor(i / period) % 64 >= 62
  const duck = drop ? 1 : 1 - .77 * exp(-j / rate * 17)
  const kick = drop ? 0 : drum[j] + rumble[j]
  left[i] = tanh(kick + left[i] * duck)
  right[i] = tanh(kick + right[i] * duck)
}

// Remove DC and subsonic energy, priming the filter with the end of the loop.
for (const channel of [left, right]) {
  const cutoff = 1 - exp(-tau * 15 / rate)
  let low = 0
  for (let i = -period; i < frames; i++) {
    low += cutoff * (channel[i < 0 ? i + frames : i] - low)
    if (i >= 0) channel[i] -= low
  }
}
postMessage({ left, right, rate }, [left.buffer, right.buffer])
close()
