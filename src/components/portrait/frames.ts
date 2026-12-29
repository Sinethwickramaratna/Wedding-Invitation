import party from '../../assets/portrait/party.webp'
import bridal from '../../assets/portrait/bridal.webp'
import turn from '../../assets/portrait/turn.webp'

type Side = 0 | 1
type Brush = CanvasRenderingContext2D

// Register each turn at the back of the neck, where it meets the fixed
// portrait. The jaw moves past this point as the face turns in profile.
// Each row gives atlas x at the join, uniform scale and canvas top.
const turns = [
  [
    [121, .96, -6],
    [464, .96, -6],
    [804, .95, -7],
    [1148, .95, -9],
  ],
  [
    [277, .935, 83],
    [623, .95, 79],
    [969, .925, 83],
    [1317, .92, 82],
  ],
] as const
const gutters = [0, 360, 720, 1060, 1406]
const center = [360, 960]
const height = 1254
const width = 720

function figure(ctx: Brush, image: HTMLImageElement, side: Side) {
  const x = side ? 685 : 0
  const w = side ? height - x : 685
  ctx.drawImage(image, x, 0, w, height, x + width/2 - center[side], 0, w, height)
}

function layer() {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return canvas.getContext('2d')!
}

// Feather the seam inside the collar. Keep the torso and jewelry still.
function pose(ctx: Brush, head: Brush, suit: HTMLImageElement, atlas: HTMLImageElement, side: Side, angle: number) {
  ctx.clearRect(0, 0, width, height)
  figure(ctx, suit, side)
  // Hold the fourth pose for the remaining scroll without retiming earlier turns.
  const i = Math.min(Math.round(angle), turns[side].length) - 1
  if (i < 0) return
  const x = gutters[i]
  const y = side ? 450 : 0
  const [neckX, scale, top] = turns[side][i]
  const joinX = side ? 421 : 283
  const seam = side ? 388 : 318
  ctx.clearRect(0, 0, width, seam)
  const w = gutters[i + 1] - x
  head.clearRect(0, 0, width, height)
  head.drawImage(atlas, x, y, w, 430,
    joinX + (x - neckX) * scale, top, w * scale, 430 * scale)
  // Blend only below the jaw and finish before the shirt or necklace.
  const fade = side ? head.createLinearGradient(0, 400, 0, 430)
                    : head.createLinearGradient(0, 341, 0, 364)
  fade.addColorStop(0, 'black')
  fade.addColorStop(1, 'transparent')
  head.globalCompositeOperation = 'destination-in'
  head.fillStyle = fade
  head.fillRect(0,0,width,height)
  head.globalCompositeOperation = 'source-over'
  ctx.save()
  if (side === 0) {
    // Follow the inner edge of the shirt in portrait coordinates. The last
    // two poses have a projecting beard that sits in front of the right lapel.
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(width, 0)
    ctx.lineTo(width, i >= 2 ? 344 : 326)
    if (i >= 2) ctx.lineTo(427, 344)
    else {
      ctx.lineTo(431, 326)
      ctx.quadraticCurveTo(431, 336, 427, 344)
    }
    ctx.bezierCurveTo(418, 361, 387, 377, 360, 392)
    ctx.bezierCurveTo(309, 362, 285, 350, 284, 324)
    ctx.lineTo(284, seam)
    ctx.lineTo(0, seam)
    ctx.closePath()
    ctx.clip()
  }
  ctx.drawImage(head.canvas, 0, 0)
  ctx.restore()
}

export function preloadFrames(redraw: () => void) {
  let disposed = false
  const images: HTMLImageElement[] = []
  const scratch = layer()

  const sources = [party, bridal, turn]
  sources.forEach(async (src, index) => {
    const image = new Image()
    image.decoding = 'async'
    image.src = src
    try {
      await image.decode()
    } catch {
      return
    }
    if (!disposed) {
      images[index] = image
      redraw()
    }
  })

  function paint(canvas: HTMLCanvasElement, side: Side, position: number) {
    const ctx = canvas.getContext('2d')
    const [start, suit, atlas] = images
    if (!ctx || (!start && !suit)) return
    // 20 wardrobe steps followed by 20 head-turn steps, composed on demand
    // from decoded layers to avoid retaining 40 full-size RGBA buffers.
    const frame = Math.round(position * 40)
    const key = [frame, !!start, !!suit, !!atlas].join('-')
    if (canvas.dataset.paint === key) return
    canvas.dataset.paint = key
    ctx.clearRect(0, 0, width, height)
    if (!start || !suit || !frame) {
      figure(ctx, start || suit, side)
      return
    }
    if (frame < 20) {
      figure(ctx, start, side)
      scratch.clearRect(0, 0, width, height)
      figure(scratch, suit, side)
      // A broad wave travels from hem to hair, bringing in lace, lapels,
      // necklace and finally the updo without fading out the silhouettes.
      const edge = height - (height + 760) * frame / 20
      const mask = ctx.createLinearGradient(0, edge, 0, edge + 760)
      mask.addColorStop(0, 'transparent')
      mask.addColorStop(1, 'black')
      ctx.globalCompositeOperation = 'destination-out'
      scratch.globalCompositeOperation = 'destination-in'
      ctx.fillStyle = scratch.fillStyle = mask
      ctx.fillRect(0, 0, width, height)
      scratch.fillRect(0, 0, width, height)
      scratch.globalCompositeOperation = 'source-over'
      ctx.globalCompositeOperation = 'lighter'
      ctx.drawImage(scratch.canvas, 0, 0)
    } else if (atlas) {
      const angle = (frame - 20) / 4
      // A single pose per exposure keeps pupils and smiles sharp.
      pose(ctx, scratch, suit, atlas, side, angle)
    } else {
      figure(ctx, suit, side)
    }
    ctx.globalCompositeOperation = 'source-over'
    ctx.globalAlpha = 1
  }
  return { paint, dispose: () => { disposed = true } }
}
