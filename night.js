const avatar = document.querySelector('.avatar')
const reply = document.querySelector('#reply')
const lines = [
  'read my name backwards.',
  'ohdrum ↔ murdho',
  'he gets the coffee.\ni get the night shift.'
]
let line = 0
let timeout
function closeReply() {
  clearTimeout(timeout)
  reply.textContent = ''
  avatar.setAttribute('aria-expanded', 'false')
}
avatar.disabled = false
avatar.addEventListener('click', () => {
  clearTimeout(timeout)
  reply.textContent = lines[line]
  line = (line + 1) % lines.length
  avatar.setAttribute('aria-expanded', 'true')
  timeout = setTimeout(closeReply, 4500)
})
document.addEventListener('click', event => {
  if (!avatar.contains(event.target)) closeReply()
  if (!music.contains(event.target)) hideTrackInfo()
})

const music = document.querySelector('.music')
const focus = music.querySelector('.focus')
const trackInfo = document.querySelector('#track-info')
let trackTimer
function showTrackInfo() {
  clearTimeout(trackTimer)
  closeReply()
  trackInfo.hidden = false
}
function hideTrackInfo() {
  clearTimeout(trackTimer)
  trackInfo.hidden = true
}
music.addEventListener('pointerenter', event => {
  if (event.pointerType === 'mouse') showTrackInfo()
})
music.addEventListener('pointerleave', event => {
  if (event.pointerType === 'mouse' && !focus.matches(':focus-visible')) hideTrackInfo()
})
focus.addEventListener('focus', () => {
  if (focus.matches(':focus-visible')) showTrackInfo()
})
focus.addEventListener('blur', hideTrackInfo)
focus.addEventListener('pointerup', event => {
  if (event.pointerType === 'mouse') return
  showTrackInfo()
  trackTimer = setTimeout(hideTrackInfo, 4500)
})

const view = document.querySelector('.view')
const layers = document.querySelectorAll('header, main, .credit')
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
    hideTrackInfo()
    if (document.body.classList.contains('quiet')) toggleView()
  }
})

// Generate the track on demand. Web Audio loops the buffer independently of
// the animation and keeps its playback position while the context is suspended.
let audio, volume, worker, pauseTimer
function musicState(label, description, active) {
  focus.querySelector('span').textContent = label
  focus.setAttribute('aria-label', description)
  focus.classList.toggle('playing', active)
}
function musicError() {
  worker?.terminate()
  worker = null
  audio?.close()
  audio = null
  musicState('retry', 'Retry focus music', false)
}
function prepareTrack() {
  audio = new AudioContext()
  volume = audio.createGain()
  volume.gain.value = 0
  volume.connect(audio.destination)
  worker = new Worker('after-hours.js?v=4')
  worker.onerror = musicError
  worker.onmessage = ({ data: { left, right, rate } }) => {
    worker = null
    const track = audio.createBuffer(2, left.length, rate)
    track.copyToChannel(left, 0)
    track.copyToChannel(right, 1)
    const source = audio.createBufferSource()
    source.buffer = track
    source.loop = true
    source.connect(volume)
    source.start()
    volume.gain.setTargetAtTime(.48, audio.currentTime, .35)
    musicState('pause', 'Pause focus music', true)
  }
  musicState('mixing', 'Cancel focus music', true)
}
focus.hidden = !window.AudioContext || !window.Worker
focus.addEventListener('click', async () => {
  clearTimeout(pauseTimer)
  if (worker) {
    worker.terminate()
    worker = null
    audio.close()
    audio = null
    musicState('focus', 'Play focus music', false)
    return
  }
  try {
    if (!audio) {
      prepareTrack()
      await audio.resume()
    } else if (focus.classList.contains('playing')) {
      volume.gain.setTargetAtTime(0, audio.currentTime, .03)
      pauseTimer = setTimeout(() => audio.suspend(), 180)
      musicState('focus', 'Resume focus music', false)
    } else {
      await audio.resume()
      volume.gain.setTargetAtTime(.48, audio.currentTime, .15)
      musicState('pause', 'Pause focus music', true)
    }
  } catch {
    musicError()
  }
})
