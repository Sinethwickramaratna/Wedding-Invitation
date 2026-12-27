import { arrivalConfig as config } from '../../config/arrivalConfig'

const svgNS = 'http://www.w3.org/2000/svg'
const carWidth = 2021
const rollingRadius = 171
const setTransform = (element: Element, value: string) => element.setAttribute('transform', value)
const bell = (t: number, center: number, width: number) => Math.exp(-(((t - center) / width) ** 2))

export function createComposition(stage: SVGSVGElement) {
  const layer = (id: string) => stage.querySelector<SVGGElement>('#' + id)!
  const landscape = layer('landscape')
  const title = layer('title')
  // The V4 subtitle and its flanking rules share a group. Increase only the
  // letterforms on small screens, keeping the two rules in place.
  const subtitle = title.querySelector('g[transform="translate(0 63)"] > g')!
  const subtitleTransform = subtitle.getAttribute('transform')!
  const vehicle = layer('vehicle')
  const wheels = [layer('front-wheel'), layer('back-wheel')]
  const driver = layer('driver')
  const passenger = layer('passenger')
  const leaves = layer('leaves')
  // Extend the last strip of paving as the car and its contact line move up.
  const road = landscape.querySelector('image')!.cloneNode() as SVGImageElement
  setTransform(road, 'translate(0 2822) scale(1 -2)')
  landscape.prepend(road)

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
    const cover = Math.max(w / 1672, h / 941)
    const focalX = w / h < 0.95 ? 480 + (w / cover) * 0.25 : 836
    const left = Math.min(0, Math.max(w - 1672 * cover, w / 2 - focalX * cover))
    const lift = h * (portrait ? config.portraitLift : config.landscapeLift)
    const top = h - 941 * cover - lift
    setTransform(landscape, `translate(${left} ${top}) scale(${cover})`)

    const fraction = portrait ? config.portraitCarWidth : config.desktopCarWidth
    scale = Math.min((w * fraction) / carWidth, (h * 0.49) / 766)
    center = (w - carWidth * scale) / 2
    travel = (w + carWidth * scale) / 2 + 10
    y = Math.max(h * 0.8 - lift, top + 941 * config.roadPosition * cover) - 766 * scale
    const titleScale = Math.min(w / 690, h / 941)
    const titleY = Math.min(h * (portrait ? config.portraitTitleY : 0.255), y - 75 * titleScale)
    setTransform(title, `translate(${w / 2} ${titleY}) scale(${titleScale})`)
    const subtitleScale = Math.min(1.44, Math.max(1, 0.82 / titleScale))
    setTransform(subtitle, `scale(${subtitleScale}) ${subtitleTransform}`)
  }

  function render(time: number) {
    const pauseEnd = config.arrival + config.pause
    const entering = Math.max(0, 1 - time / config.arrival)
    const leaving = Math.min(1, Math.max(0, (time - pauseEnd) / config.departure))
    const position = entering ** 2 - leaving ** 2
    const offset = travel * position
    setTransform(vehicle, `translate(${center + offset} ${y}) scale(${scale})`)

    // Original perspective transforms surround each rotating wheel group.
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
    setTransform(driver, `rotate(${him * config.characterIntensity} 1157 217)`)
    setTransform(passenger, `rotate(${her * config.characterIntensity} 1363 223)`)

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
