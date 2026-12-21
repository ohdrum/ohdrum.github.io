const avatar = document.querySelector('.avatar')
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
    if (document.body.classList.contains('quiet')) toggleView()
  }
})
