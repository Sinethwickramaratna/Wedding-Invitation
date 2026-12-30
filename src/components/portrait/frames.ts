import party from '../../assets/portrait/party.webp'
import bridal from '../../assets/portrait/bridal.webp'
import turn from '../../assets/portrait/turn.webp'
import bridePoses from '../../assets/portrait/bride-poses.webp'

type Side = 0 | 1
type Brush = CanvasRenderingContext2D

// Register each turn at the back of the neck, where it meets the fixed
// portrait. The jaw moves past this point as the face turns in profile.
// Each row gives atlas x at the join, uniform scale and canvas top.
const turns = [
  [121, .96, -6],
  [464, .96, -6],
  [804, .95, -7],
  [1148, .95, -9],
] as const
const gutters = [0, 360, 720, 1060, 1406]
const height = 1254
const width = 720

// Each bride frame includes the body, so the neck never needs a seam.
function figure(ctx: Brush, image: HTMLImageElement, side: Side, pose = 0) {
  if (side === 0) {
    ctx.drawImage(image, 0, 0)
    return
  }
  const w = image.naturalWidth / 3
  const h = image.naturalHeight / 2
  ctx.drawImage(image, pose % 3 * w, Math.floor(pose / 3) * h, w, h,
    (width - w) / 2, height - h, w, h)
}

const compact = matchMedia('(max-width: 850px), (pointer: coarse) and (max-width: 1100px)').matches
export const portraitWidth = compact ? 432 : width
export const portraitHeight = compact ? 752 : height

function layer() {
  const canvas = document.createElement('canvas')
  canvas.width = portraitWidth
  canvas.height = portraitHeight
  const ctx = canvas.getContext('2d')!
  ctx.scale(portraitWidth / width, portraitHeight / height)
  return ctx
}

// Feather the seam inside the collar. Keep the torso and jewelry still.
function groomPose(ctx: Brush, head: Brush, suit: HTMLImageElement, atlas: HTMLImageElement, angle: number) {
  ctx.clearRect(0, 0, width, height)
  figure(ctx, suit, 0)
  // Hold the fourth pose for the remaining scroll without retiming earlier turns.
  const i = Math.min(Math.round(angle), turns.length) - 1
  if (i < 0) return
  const x = gutters[i]
  const [neckX, scale, top] = turns[i]
  const joinX = 283
  const seam = 318
  ctx.clearRect(0, 0, width, seam)
  const w = gutters[i + 1] - x
  head.clearRect(0, 0, width, height)
  head.drawImage(atlas, x, 0, w, 430,
    joinX + (x - neckX) * scale, top, w * scale, 430 * scale)
  // Blend only below the jaw and finish before the shirt or necklace.
  const fade = head.createLinearGradient(0, 341, 0, 364)
  fade.addColorStop(0, 'black')
  fade.addColorStop(1, 'transparent')
  head.globalCompositeOperation = 'destination-in'
  head.fillStyle = fade
  head.fillRect(0,0,width,height)
  head.globalCompositeOperation = 'source-over'
  ctx.save()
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
  ctx.drawImage(head.canvas, 0, 0, width, height)
  ctx.restore()
}

let decoded: Promise<(HTMLImageElement | undefined)[]> | undefined

// Start decoding when the doors open, before the first swipe. StrictMode
// and the mounted portrait share the same image objects.
export function warmPortrait() {
  return decoded ??= Promise.all([party, bridal, turn, bridePoses].map(async src => {
    const image = new Image()
    image.decoding = 'async'
    image.src = src
    try {
      await image.decode()
      return image
    } catch {
      return
    }
  }))
}

export function preloadFrames(redraw: () => void) {
  let disposed = false
  let images: (HTMLImageElement | undefined)[] = []
  const scratch = layer()
  warmPortrait().then(loaded => {
    if (disposed) return
    images = loaded
    redraw()
  })

  function paint(canvas: HTMLCanvasElement, side: Side, position: number) {
    const ctx = canvas.getContext('2d')
    const [partySuit, weddingSuit, atlas, bride] = images
    const start = side ? bride : partySuit
    const suit = side ? bride : weddingSuit
    if (!ctx || (!start && !suit)) return
    // 20 wardrobe steps followed by 20 head-turn steps, composed on demand
    // from decoded layers to avoid retaining 40 full-size RGBA buffers.
    const frame = Math.round(position * 40)
    // Several scroll positions use exactly the same atlas cell.
    const key = String(frame >= 20 ? 20 + Math.min(4, Math.round((frame - 20) / 4))
      : side && frame >= 12 ? 20 : frame)
    if (canvas.dataset.paint === key) return
    canvas.dataset.paint = key
    ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0)
    ctx.clearRect(0, 0, width, height)
    if (!start || !suit || !frame) {
      figure(ctx, (start || suit)!, side)
      return
    }
    // The two portraits have different head angles. Switch the whole upper
    // portrait together when the wardrobe wave reaches the shoulders.
    if (side === 1 && frame >= 12 && frame < 20) {
      figure(ctx, suit, side, 1)
    } else if (frame < 20) {
      figure(ctx, start, side)
      scratch.clearRect(0, 0, width, height)
      figure(scratch, suit, side, 1)
      // A broad wave travels from hem to hair, bringing in lace, lapels,
      // necklace and finally the updo without fading out the silhouettes.
      const edge = height - (height + 760) * frame / 20
      const mask = side
        ? ctx.createLinearGradient(0, Math.max(410, edge), 0, height + 320 - frame * 95)
        : ctx.createLinearGradient(0, edge, 0, edge + 760)
      mask.addColorStop(0, 'transparent')
      mask.addColorStop(1, 'black')
      ctx.globalCompositeOperation = 'destination-out'
      scratch.globalCompositeOperation = 'destination-in'
      ctx.fillStyle = scratch.fillStyle = mask
      ctx.fillRect(0, 0, width, height)
      scratch.fillRect(0, 0, width, height)
      scratch.globalCompositeOperation = 'source-over'
      ctx.globalCompositeOperation = 'lighter'
      ctx.drawImage(scratch.canvas, 0, 0, width, height)
    } else if (side === 1) {
      const pose = 1 + Math.min(4, Math.round((frame - 20) / 4))
      figure(ctx, suit, side, pose)
    } else if (atlas) {
      const angle = (frame - 20) / 4
      // A single pose per exposure keeps pupils and smiles sharp.
      groomPose(ctx, scratch, suit, atlas, angle)
    } else {
      figure(ctx, suit, side)
    }
    ctx.globalCompositeOperation = 'source-over'
    ctx.globalAlpha = 1
  }
  return { paint, dispose: () => { disposed = true } }
}
