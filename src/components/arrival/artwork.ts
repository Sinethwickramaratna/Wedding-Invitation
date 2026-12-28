import stage from '../../assets/arrival/stage.svg?raw'
import coast from '../../assets/arrival/coast.webp'
import mobileCoast from '../../assets/arrival/coast-mobile.webp'
import mustang from '../../assets/arrival/mustang.webp'
import petal from '../../assets/arrival/petal.svg?raw'

export const backgrounds = {
  portrait: { url: mobileCoast, width: 852, height: 1847 },
  landscape: { url: coast, width: 1672, height: 941 },
}

export const artwork = stage
  .replace('__MUSTANG__', mustang)
  .replace('<defs>', '<defs><g id="arrival-petal">' + petal.slice(petal.indexOf('>') + 1, petal.lastIndexOf('</svg>')) + '</g>')

export async function decodeArtwork(portrait: boolean) {
  const background = portrait ? backgrounds.portrait : backgrounds.landscape
  await Promise.all([background.url, mustang].map(async (url) => {
    const image = new Image()
    image.src = url
    await image.decode()
  }))
}
