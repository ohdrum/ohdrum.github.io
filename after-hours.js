// After Hours. Render 32 bars of 120 bpm dub techno once, off the UI thread.
// All voices, including the percussion, are synthesized from oscillators and noise.
const rate = 24000
const beat = .5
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

const chords = [[53,60,63,68,72], [49,56,60,65,68], [51,58,65,67,70], [48,55,58,63,67]]
const bells = [72,75,77,79,75,72,70,67,72,70,65,67]
for (let bar = 0; bar < 32; bar++) {
  const start = bar * 4 * beat
  const part = Math.floor(bar / 2) % 4
  const root = [29, 25, 27, 24][part]
  const chord = chords[part]
  const breakBar = bar % 16 === 15

  // Two detuned voices per note, drifting in opposite directions.
  if (bar % 2 === 0) chord.forEach((key, i) => {
    const w = pitch(key)
    const pan = [-.2, .4, -.54, .6, -.6][i]
    for (const side of [-1, 1]) voice(start, 6.6, pan * side, .36, t => {
      const envelope = sin(PI * t / 6.6) ** 2
      const p = w * t * (1 + .0018 * side) + .6 * sin(t * 2.7 + i)
      return .023 * envelope * (sin(p) + .19 * sin(2 * p) + .09 * sin(3 * p))
    })
  })

  for (const step of bar % 2 ? [3, 10.06] : [2, 7.05, 14]) {
    const level = (step < 5 ? 1 : .6) * (.85 + .15 * noise())
    chord.slice(1).forEach((key, i) => {
      const w = pitch(key) * (1 + noise() * .0018)
      voice(start + step * .125, .85, (i - 1.5) * .11, .88, t => {
        const p = w * t
        const tone = sin(p + .37) + .33 * sin(2*p) + .18 * sin(3*p) + .09 * sin(4*p)
        return .045 * level * (1 - exp(-t * 190)) * exp(-t * 8) * tone
      })
    })
  }

  if (bar % 8 >= 2) {
    const n = (bar % 8 - 2) * 2
    for (const j of [0, 1]) {
      const w = pitch(bells[n + j])
      voice(start + [.629, 1.38][j], 2, .35 * noise(), .75, t => {
        const ring = sin(t * w * 2.003)
        return .038 * (1 - exp(-t * 96)) * exp(-t * 3.1) * (sin(t*w + .24*ring*exp(-t*8)) + .12*ring)
      })
    }
  }

  // Bass and percussion on a slightly swung sixteenth-note grid.
  if (!breakBar) for (const step of [1,2,3,6,7,9,10,12,14,15]) {
    const w = pitch(root + (step === 7 ? 12 : step === 15 && bar % 2 ? 7 : 0))
    const level = [.1, .15, .29, .1][step % 4]
    const len = step === 10 ? .22 : .123
    voice(start + step * .125, len, 0, 0, t => {
      const p = w * t
      const harmonics = .43 * sin(2*p) + .27 * sin(3*p) + .1 * sin(4*p)
      return level * min(1, t*120, (len-t)*100) * exp(-t*4) * tanh(1.25*sin(p) + exp(-t*14)*harmonics)
    })
  }
  for (let b = 0; b < 4; b++) {
    if (breakBar && b >= 2) break
    const at = start + b * beat
    hat(at + .251, bar % 8 < 2 ? 32 : 18, .086 + .01 * noise(), .22)
    if (bar >= 2) hat(at + .386, 65, .038, -.32)
    if (bar % 4 >= 2) hat(at + .132, 85, .025, .5)
    if (b % 2 && bar >= 4) {
      let hi = 0, lo = 0
      voice(at + .008, .32, -.06, .36, t => {
        hi += .6 * (noise() - hi)
        lo += .27 * (hi - lo)
        return .1 * (hi - lo) * (exp(-t*17) + exp(-(t % .012)*250 - t*44))
      })
    }
    if (bar % 2) {
      const w = pitch(root + 24 + (b % 2 ? 7 : 12))
      voice(at + (b % 2 ? .377 : .132), .28, .45 * noise(), .5, t =>
        .048 * sin(w*t + 1.9*sin(2*w*t)*exp(-t*76)) * exp(-t*25) * min(1, t*400))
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
    left[i] += .4 * r
    right[i] += .4 * l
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

// Leave a little space for each kick. Drop the beat every sixteen bars.
for (let i = 0; i < frames; i++) {
  const time = i / rate, t = time % beat
  const drop = time % 32 >= 31
  const duck = drop ? 1 : 1 - .74 * exp(-t * 10)
  const phase = tau * (49*t + 2.25*(1-exp(-t*39)) + .43*(1-exp(-t*340)))
  const kick = drop ? 0 : .61 * min(1,t*1600) * exp(-t*9.5) * (tanh(1.6*sin(phase)) + .17*noise()*exp(-t*320))
  left[i] = tanh(kick + left[i] * duck)
  right[i] = tanh(kick + right[i] * duck)
}
postMessage({ left, right, rate }, [left.buffer, right.buffer])
close()
