import stage from '../../assets/arrival/stage.svg?raw'
import coast from '../../assets/arrival/coast.webp'
import painting from '../../assets/arrival/painting.webp'
import portrait from '../../assets/arrival/portrait.webp'
import petal from '../../assets/arrival/petal.svg?raw'

// Local V4 markup only. Every clipped body part references the same painting.
export const artwork = stage
  .replace('__COAST__', coast)
  .replace('__PAINTING__', painting)
  .replace('__PORTRAIT__', portrait)
  .replace('<defs>', '<defs><g id="arrival-petal">' + petal.slice(petal.indexOf('>') + 1, petal.lastIndexOf('</svg>')) + '</g>')

export async function decodeArtwork() {
  await Promise.all([coast, painting, portrait].map(async (url) => {
    const image = new Image()
    image.src = url
    await image.decode()
  }))
}
