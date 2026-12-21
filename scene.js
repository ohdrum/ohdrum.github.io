// The canvas and picture share the same native dimensions, crop and focal point.
const scene = document.querySelector('.night')
const canvas = document.querySelector('.scene canvas')
const ctx = canvas.getContext('2d')
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')

// Coordinates in the two original illustrations, including the fingers over the screen.
const wide = {
  mug: [1381, 705], water: [925, 789], sky: [690, 0, 895, 625],
  screen: [1117, 506, 1],
  glass: 'M1117 506 H1212 L1230 554 L1206 558 L1194 567 L1184 569 L1171 584 H1144 Z'
}
const tall = {
  mug: [707, 1514], water: [365, 1571], sky: [120, 880, 732, 544],
  screen: [477, 1328, .91],
  glass: 'M477 1328 H555 L574 1376 L554 1379 L545 1388 L536 1391 L524 1401 H503 Z'
}

// Sample the illustration once to find the aurora and the lights reflected in the sea.
function sampleLights({ sky, water }) {
  const [x, y, w, h] = sky
  const mask = document.createElement('canvas')
  mask.width = Math.ceil(w / 3)
  mask.height = Math.ceil(h / 3)
  const brush = mask.getContext('2d')
  brush.drawImage(scene, x, y, w, h, 0, 0, mask.width, mask.height)
  const hues = brush.getImageData(0, 0, mask.width, mask.height)
  const pixels = hues.data
  for (let i = 0; i < pixels.length; i += 4) {
    const [red, green, blue] = [pixels[i], pixels[i + 1], pixels[i + 2]]
    pixels[i + 3] = Math.min(green - red * 2, blue - red, green - 36) * 2
  }
  brush.putImageData(hues, 0, 0)

  const [width, horizon] = water
  const lights = []
  ctx.drawImage(scene, 0, horizon - 48, width, 134, 0, 0, width, 134)
  const strip = ctx.getImageData(0, 0, width, 134).data
  for (let row = 0; row < 134; row += 3) {
    for (let col = row % 7; col < width; col += 7) {
      const i = (row * width + col) * 4
      if (strip[i] > 193 && strip[i + 1] > 118) {
        lights.push({ x: col, y: horizon - 48 + row, phase: i % 31, speed: 1 + (i % 7) / 3 })
      }
    }
  }
  return { mask, lights }
}

function aurora(t, [x, y, w, h], mask) {
  ctx.save()
  ctx.drawImage(mask, x, y, w, h)
  ctx.globalCompositeOperation = 'source-in'
  const wave = ctx.createLinearGradient(x, y, x + w, y + w * .18)
  for (let i = 0; i <= 30; i++) {
    const brightness = Math.sin(i * .62 - t * .58) + .36 * Math.sin(i * 1.8 + t * .8)
    const color = brightness > 0 ? '56,255,199' : '5,22,82'
    wave.addColorStop(i / 30, 'rgba(' + color + ',' + Math.abs(brightness) * .32 + ')')
  }
  ctx.fillStyle = wave
  ctx.fillRect(x, y, w, h)
  ctx.restore()
}

function twinkle(t, lights, horizon) {
  ctx.save()
  ctx.fillStyle = '#fff6c1'
  for (const { x, y, phase, speed } of lights) {
    const pulse = (1 + Math.sin(t * speed + phase)) / 2
    if (y < horizon) {
      ctx.globalAlpha = .45 * pulse ** 4
      ctx.fillRect(x - 1, y - 3, 2, 6)
      ctx.fillRect(x - 3, y - 1, 6, 2)
    } else {
      ctx.globalAlpha = .65 * pulse ** 2
      ctx.fillRect(x + Math.round(4 * Math.sin(phase + t)), y, 4 + Math.round(pulse * 6), 2)
    }
  }
  ctx.restore()
}

function steam(t, [x, y]) {
  ctx.save()
  ctx.fillStyle = '#d1edff'
  for (let strand = 0; strand < 2; strand++) {
    for (let i = 0; i < 48; i++) {
      const height = i / 48
      const curl = t * 1.9 - height * 11 + strand * 1.6
      const drift = height * (16 + 9 * Math.sin(t * .8 + strand))
      const offset = drift + (3 + 9 * height) * Math.sin(curl)
      ctx.globalAlpha = (.19 + .1 * Math.cos(curl * 1.7)) * (1 - height) ** .8
      ctx.fillRect(x + 2 * Math.round(offset / 2) - 4, y - 2 * i - 4, 6 + 4 * height, 5)
    }
  }
  ctx.restore()
}

const lines = [38, 61, 23, 45, 28, 12, 72, 33, 54, 18, 12, 42, 59, 35, 18, 9]
function code(t, [x, y, scale], glass) {
  ctx.save()
  ctx.clip(glass)
  ctx.translate(x, y)
  ctx.transform(scale, 0, .35 * scale, scale, 0, 0)
  ctx.fillStyle = '#00151e'
  ctx.fillRect(-6, -2, 110, 88)
  const progress = t * 1.25
  const step = Math.floor(progress)
  const fraction = progress - step
  for (let row = 0; row <= 13; row++) {
    const n = (step + row) % lines.length
    const left = 4 + (n % 4) * 4
    const top = 4 + row * 5 - Math.max(0, fraction * 10 - 5)
    const length = row === 13 ? lines[n] * Math.min(1, fraction * 2) : lines[n]
    ctx.fillStyle = n % 4 === 0 ? '#00bed5' : '#00e9a1'
    ctx.fillRect(left, top, length * .53, 2)
    if (length > 12) ctx.fillRect(left + length * .53 + 3, top, length * .47 - 3, 2)
  }
  ctx.restore()
}

let frame
function startScene() {
  cancelAnimationFrame(frame)
  canvas.width = scene.naturalWidth
  canvas.height = scene.naturalHeight
  if (!ctx || reducedMotion.matches || document.hidden || !canvas.width) return
  const layout = canvas.width > canvas.height ? wide : tall
  const glass = new Path2D(layout.glass)
  const { mask, lights } = sampleLights(layout)
  let last = -Infinity
  function paint(now) {
    frame = requestAnimationFrame(paint)
    if (now - last < 65) return
    last = now
    const seconds = now / 1000
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    aurora(seconds, layout.sky, mask)
    twinkle(seconds, lights, layout.water[1])
    steam(seconds, layout.mug)
    code(seconds, layout.screen, glass)
  }
  paint(performance.now())
}

scene.addEventListener('load', startScene)
reducedMotion.addEventListener('change', startScene)
document.addEventListener('visibilitychange', startScene)
if (scene.complete) startScene()
