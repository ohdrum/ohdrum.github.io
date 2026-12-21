const clock = document.querySelector('time')
const helsinki = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Helsinki', timeStyle: 'medium'
})
function tick() {
  const now = new Date()
  clock.dateTime = now.toISOString()
  clock.textContent = helsinki.format(now)
}
tick()
setInterval(tick, 1000)

const buddy = document.querySelector('.buddy')
const reply = document.querySelector('#reply')
const lines = [
  'read my name backwards.',
  'ohdrum ↔ murdho',
  'he gets the coffee. i get the night shift.'
]
let line = 0
let timeout
function closeReply() {
  clearTimeout(timeout)
  reply.textContent = ''
  buddy.setAttribute('aria-expanded', 'false')
}
buddy.disabled = false
buddy.addEventListener('click', () => {
  clearTimeout(timeout)
  reply.textContent = lines[line]
  line = (line + 1) % lines.length
  buddy.setAttribute('aria-expanded', 'true')
  timeout = setTimeout(closeReply, 4500)
})
document.addEventListener('click', event => {
  if (!buddy.contains(event.target)) closeReply()
})

const view = document.querySelector('.view')
const layers = document.querySelectorAll('header, main, .place')
function toggleView() {
  const quiet = document.body.classList.toggle('quiet')
  layers.forEach(layer => { layer.inert = quiet })
  view.setAttribute('aria-pressed', quiet)
  view.setAttribute('aria-label', quiet ? 'Show text' : 'Hide text and enjoy the view')
}
view.hidden = false
view.addEventListener('click', toggleView)
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    closeReply()
    if (document.body.classList.contains('quiet')) toggleView()
  }
})

// A little night tune. The second half plays the melody backwards.
function playLoop(context) {
  const chords = [[50, 57, 61, 66], [45, 52, 59, 64], [47, 54, 57, 62], [43, 50, 57, 59]]
  const melody = [78, 81, 85, 83, 81, 76, 78, 73]
  function note(key, start, duration, level, attack) {
    const voice = context.createOscillator()
    const gain = context.createGain()
    voice.frequency.value = 440 * 2 ** ((key - 69) / 12)
    gain.gain.setValueAtTime(0, start)
    gain.gain.linearRampToValueAtTime(level, start + attack)
    gain.gain.exponentialRampToValueAtTime(.0001, start + duration)
    voice.connect(gain).connect(context.destination)
    voice.start(start)
    voice.stop(start + duration)
  }
  let bar = 0
  let next = context.currentTime
  function schedule() {
    if (context.state !== 'running' || next > context.currentTime + 1) return
    next = Math.max(next, context.currentTime)
    for (const key of chords[bar % 4]) note(key, next, 8, .048, 1.6)
    for (let i = 0; i < 2; i++) {
      const index = bar * 2 + i
      const key = melody[index < 8 ? index : 15 - index]
      const start = next + i * 1.5
      note(key, start, 3.8, .044, .07)
      note(key, start + .55, 3, .012, .1)
    }
    next += 4
    bar = (bar + 1) % 8
  }
  schedule()
  setInterval(schedule, 500)
}

const sound = document.querySelector('.sound')
let music
sound.hidden = !window.AudioContext
sound.addEventListener('click', async () => {
  if (!music) {
    music = new AudioContext()
    playLoop(music)
    music.onstatechange = () => {
      const playing = music.state === 'running'
      sound.setAttribute('aria-pressed', playing)
      sound.querySelector('span').textContent = playing ? 'sound on' : 'sound off'
    }
    music.onstatechange()
    await music.resume()
  } else if (music.state === 'running') {
    await music.suspend()
  } else {
    await music.resume()
  }
})
