import { arrivalConfig as config } from '../../config/arrivalConfig'

import { backgrounds } from './artwork'

const svgNS = 'http://www.w3.org/2000/svg'
const carWidth = 2135
const tireContactY = 730
const rollingRadius = 156
const setTransform = (element: Element, value: string) => element.setAttribute('transform', value)
const bell = (t: number, center: number, width: number) => Math.exp(-(((t - center) / width) ** 2))

export function createComposition(stage: SVGSVGElement) {
  const layer = (id: string) => stage.querySelector<SVGGraphicsElement>('#' + id)!
  const landscape = layer('landscape')
  const coast = layer('coast')
  const road = layer('road-extension')
  const title = layer('title')
  const subtitle = layer('subtitle')
  const vehicle = layer('vehicle')
  const wheels = ['front-wheel', 'back-wheel', 'far-front-wheel', 'far-back-wheel'].map(layer)
  const driver = layer('driver')
  const passenger = layer('passenger')
  const leaves = layer('leaves')

  // Sample once so resizing and pausing preserve every petal's trajectory.
  const petals = Array.from({ length: config.petalCount }, (_, i) => {
    const leaf = document.createElementNS(svgNS, 'use')
    leaf.setAttribute('href', '#arrival-petal')
    const depth = Math.random()
    leaf.setAttribute('opacity', String(0.45 + 0.48 * depth))
    leaves.append(leaf)
    return {
      leaf,
      depth,
      x: Math.random(),
      y: (i + Math.random()) / config.petalCount,
      phase: Math.random() * Math.PI * 2,
      speed: 0.062 + 0.064 * depth + 0.024 * Math.random(),
      flutter: 1.4 + Math.random() * 2.1,
      spin: (Math.random() - 0.5) * 160,
      wind: 0.024 + Math.random() * 0.046,
    }
  })

  let w = 0,
    h = 0,
    scale = 1,
    center = 0,
    y = 0,
    travel = 0
  function resize(width: number, height: number) {
    w = width
    h = height
    const portrait = w < h
    const background = portrait ? backgrounds.portrait : backgrounds.landscape
    if (coast.getAttribute('href') !== background.url) {
      coast.setAttribute('href', background.url)
      coast.setAttribute('width', String(background.width))
      coast.setAttribute('height', String(background.height))
      road.style.display = portrait ? 'none' : ''
    }
    const cover = Math.max(w / background.width, h / background.height)
    const left = (w - background.width * cover) / 2
    const excessHeight = background.height * cover - h
    // Anchor the portrait crop near the road to keep the sunset above the car.
    const top = portrait ? -excessHeight * 0.88 : -excessHeight - h * config.landscapeLift
    setTransform(landscape, `translate(${left} ${top}) scale(${cover})`)

    const fraction = portrait ? config.portraitCarWidth : config.desktopCarWidth
    scale = Math.min((w * fraction) / carWidth, (h * 0.49) / tireContactY)
    center = (w - carWidth * scale) / 2
    // Include the cast shadow beyond the rear bumper when leaving the frame.
    travel = (w + carWidth * scale) / 2 + 90 * scale + 10
    const contactY = portrait
      ? h * config.portraitRoadPosition
      : Math.max(h * (0.8 - config.landscapeLift), top + background.height * config.roadPosition * cover)
    const carTop = contactY - tireContactY * scale
    y = carTop - (portrait ? h * config.portraitCarLift : 0)
    const titleScale = Math.min(w / 690, h / 941)
    const titleY = Math.min(h * (portrait ? config.portraitTitleY : 0.255), carTop - 75 * titleScale)
    setTransform(title, `translate(${w / 2} ${titleY}) scale(${titleScale})`)
    const subtitleScale = Math.min(1.24, Math.max(1, 0.82 / titleScale))
    setTransform(subtitle, `scale(${subtitleScale})`)
  }

  function render(time: number) {
    const pauseEnd = config.arrival + config.pause
    const entering = Math.max(0, 1 - time / config.arrival)
    const leaving = Math.min(1, Math.max(0, (time - pauseEnd) / config.departure))
    const position = entering ** 2 - leaving ** 2
    const offset = travel * position
    setTransform(vehicle, `translate(${center + offset} ${y}) scale(${scale})`)

    // The hub transforms project each rotating circle onto the drawn wheel.
    // A negative change in X produces a counterclockwise change in angle.
    const degrees = ((offset / (rollingRadius * scale)) * 180) / Math.PI
    for (const wheel of wheels) setTransform(wheel, `rotate(${degrees})`)

    // Map configurable phase lengths onto the source choreography in seconds.
    const t =
      time < config.arrival
        ? (1 - entering) * 2.15
        : time < pauseEnd
          ? 2.15 + ((time - config.arrival) / config.pause) * 2.1
          : 4.25 + leaving * 1.9
    const moving = Math.abs(position)
    const him = 1.25 * Math.sin(t * 5) * moving + 2.6 * bell(t, 2.67, 0.36) - 0.7 * bell(t, 3.4, 0.28)
    const her =
      -1.1 * Math.sin(t * 5.6) * moving - 3.25 * bell(t, 3.29, 0.49) + 0.75 * bell(t, 4.22, 0.3)
    // Pivot at the neck inside fixed clips to preserve facial proportions.
    setTransform(driver, `rotate(${-him * config.characterIntensity} 1205 238)`)
    setTransform(passenger, `rotate(${-her * config.characterIntensity} 1395 247)`)

    const petalScale = Math.min(w / 600, h / 820)
    for (const p of petals) {
      const phase = time * p.flutter + p.phase
      const gust = Math.sin(time * 0.85 + p.phase) * 0.024 + Math.sin(phase) * 0.014
      const x = (((p.x + time * p.wind + gust + 1) % 1) * 1.15 - 0.075) * w
      const fall = (p.y + time * p.speed) % 1
      const y = (fall * 1.14 - 0.07) * h + 8 * petalScale * Math.cos(phase)
      const scale = petalScale * (0.43 + p.depth * 0.85)
      const turn = 0.24 + 0.76 * Math.abs(Math.cos(phase * 0.75))
      const angle = p.phase * 57.3 + p.spin * time + 34 * Math.sin(phase)
      setTransform(p.leaf, `translate(${x} ${y}) rotate(${angle}) scale(${scale} ${scale * turn})`)
    }
  }
  return { resize, render }
}
