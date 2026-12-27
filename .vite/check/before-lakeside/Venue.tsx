import * as T from 'three'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { useLayoutEffect, useRef } from 'react'
import { entranceConfig as c } from '../../config/entranceConfig'
import { Studio } from './studio'
import { Florist } from './botanical'
import { doors, facade } from './architecture'
import { garden, lanterns, type Flame } from './Garden'
import { atmosphere } from './ambience'
import muralUrl from '../../assets/entrance/villa-fresco.webp'

import turfUrl from '../../assets/entrance/turf.webp'
import oakUrl from '../../assets/entrance/oak.webp'
import stoneUrl from '../../assets/entrance/stone.webp'
import gardenUrl from '../../assets/entrance/garden.webp'
import bloomsUrl from '../../assets/entrance/flowers.webp'
import { invitation } from './Invitation'
import { porticoLight } from './sunlight'

const mobile =
  matchMedia('(pointer:coarse)').matches || innerWidth < 800 || navigator.hardwareConcurrency <= 4
const images = [muralUrl, gardenUrl, bloomsUrl, turfUrl, oakUrl, stoneUrl].map((url) => {
  const image = new Image()
  image.src = url
  return image
})
// Decode before the first frame so textures never swap in place.
export const decoded = Promise.all(images.map((image) => image.decode()))
interface Props {
  active: boolean
  motion: {
    scroll: number
    open: number
    travel: number
    light: number
    unlock: number
    quiet: boolean
    hover: boolean
    idle: boolean
  }
  buttons: (HTMLButtonElement | null)[]
  ready: () => void
  fail: () => void
}
function createWorld(gl: T.WebGLRenderer, scene: T.Scene) {
  const [fresco, coast, flowers, grass, oak, stone] = images
  const s = new Studio(oak, stone),
    outside = new T.Group(),
    lawn = new T.Group()
  scene.add(outside, lawn)
  const room = new RoomEnvironment(),
    pmrem = new T.PMREMGenerator(gl)
  const env = pmrem.fromScene(room, 0.04)
  scene.environment = env.texture
  scene.environmentIntensity = c.lighting.environment
  room.dispose()
  pmrem.dispose()
  const [mural, landscape, blooms, turf] = [fresco, coast, flowers, grass].map((image) => {
    const texture = s.tex(new T.Texture(image))
    texture.colorSpace = T.SRGBColorSpace
    texture.needsUpdate = true
    return texture
  })
  blooms.anisotropy = Math.min(4, gl.capabilities.getMaxAnisotropy())
  turf.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy())
  const florist = new Florist(s, mobile, blooms),
    flames: Flame[] = []
  facade(s, outside, mural, coast)
  const door = doors(s, outside)
  const sways = florist.entrance(outside, c.door.width, c.door.height)
  lanterns(s, outside, flames)
  const frameGarden = garden(s, lawn, florist, flames, landscape, turf)
  const title = invitation(s, scene)
  const shadows = porticoLight(s, outside)
  const sunset = new T.DirectionalLight('#ffbf80', c.lighting.garden)
  sunset.position.set(3, 2, -7)
  scene.add(sunset)
  let primed = false
  let scroll = 0
  const air = new T.Group()
  scene.add(air)
  const animate = atmosphere(s, air, mobile)
  const sun = new T.DirectionalLight('#ffdfb7', c.lighting.sun)
  sun.position.set(-4.25, 5.45, 5)
  sun.castShadow = c.effects.shadows
  Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 0.1, far: 16 })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.mapSize.setScalar(mobile ? c.mobile.shadowSize : 1024)
  sun.shadow.radius = 2.5
  sun.shadow.normalBias = 0.007
  sun.shadow.bias = -0.00022
  const sky = new T.HemisphereLight('#fff8ed', '#dfbb9c', c.lighting.sky)
  const candles = [-1, 1].map((side) => {
    const l = new T.PointLight('#ffad49', 0.5, 1.6)
    l.position.set(side * 1.86, 0.68, 0.74)
    return l
  })
  scene.add(sun, sky, ...candles)
  const point = new T.Vector3()
  function update(
    camera: T.PerspectiveCamera,
    width: number,
    height: number,
    t: number,
    delta: number,
    { motion: m, buttons }: Props,
  ) {
    const { start, end, fov, eyeTarget, idleIntensity } = c.camera
    const aspect = width / height,
      travel = m.travel
    scroll = m.quiet ? m.scroll : T.MathUtils.damp(scroll, m.scroll, c.terrace.damping, delta)
    // Let the camera ease away from the invitation before it passes the beds.
    const approach = m.quiet ? 0 : scroll * (0.47 + 0.53 * scroll)
    const portrait = T.MathUtils.smoothstep(0.88 - aspect, 0, 0.24)
    // Use a fixed lens throughout the move. Changing the focal length while
    // walking made the distant coast recede as the foreground came closer.
    camera.fov = fov + portrait * 4
    const fit = Math.max(6.52, 4.1 / aspect)
    const distance = Math.max(start[2], fit / (2 * Math.tan(T.MathUtils.degToRad(camera.fov / 2))))
    const breath = m.idle && !m.quiet && c.effects.camera ? idleIntensity : 0
    // Frame the taller doorway by shifting the lens, keeping the jambs vertical.
    // Level the view before crossing the threshold.
    const shift = ((eyeTarget - start[1]) / fit) * (1 - T.MathUtils.smoothstep(travel, 0, 0.41))
    camera.setViewOffset(width, height, 0, -height * shift, width, height)
    camera.position.set(
      T.MathUtils.lerp(start[0], end[0], travel) + breath * Math.sin(t * 0.53),
      T.MathUtils.lerp(start[1], end[1], travel) + breath * Math.sin(t * 0.78),
      T.MathUtils.lerp(distance, end[2], travel) + (c.terrace.endZ - end[2]) * approach,
    )
    camera.rotation.set(
      c.terrace.pitch * approach -
        portrait * c.mobile.lift * 2 * Math.tan(T.MathUtils.degToRad(camera.fov / 2)),
      0,
      0,
    )
    camera.updateMatrixWorld()
    title.update(camera, travel, scroll, t)
    shadows(c.effects.shadows ? t : 0)
    // Prime materials once under the arrival, then skip hidden flowers until the latch moves.
    frameGarden(camera.aspect, portrait, !m.idle || !primed)
    primed = true
    sunset.intensity = c.lighting.garden * (0.45 + 0.55 * m.light)
    scene.environmentIntensity = T.MathUtils.lerp(c.lighting.environment, 0.18 + 0.09 * scroll, travel)
    outside.visible = camera.position.z > -1.7

    sun.shadow.autoUpdate = outside.visible

    door.pivots.forEach((pivot, i) => {
      pivot.rotation.y = (i === 0 ? 1 : -1) * T.MathUtils.degToRad(c.door.angle) * m.open
      door.handles[i].rotation.x =
        -T.MathUtils.degToRad(c.door.handleRotation) *
        m.unlock *
        (1 - T.MathUtils.smoothstep(m.open, 0, 0.23))
      const button = buttons[i]
      if (button && m.open === 0) {
        door.anchors[i].getWorldPosition(point).project(camera)
        button.style.left = (point.x + 1) * 50 + '%'
        button.style.top = (1 - point.y) * 50 + '%'
        button.style.width = Math.max(44, (height * 0.26) / fit) + 'px'
        button.style.height = Math.max(48, (height * 0.36) / fit) + 'px'
      }
    })
    door.monogram.scale.setScalar(Math.max(0.0001, 1 - m.unlock * 1.25))
    door.monogram.visible = m.open === 0
    const shimmer =
      m.idle && c.effects.shimmer && !m.quiet
        ? Math.pow(Math.max(0, Math.cos((t * 2 * Math.PI) / c.ambient.shimmerInterval)), 18)
        : 0
    door.ink?.emissive.set('#ffd177').multiplyScalar(0.16 * shimmer)
    door.handleGold.emissive.set('#ffd177').multiplyScalar(m.hover ? 0.24 : 0.09 * shimmer)
    candles.forEach(
      (l, i) => (l.intensity = c.effects.candles ? 0.48 + 0.012 * Math.sin(t * 3.7 + i) : 0.48),
    )
    sky.intensity = T.MathUtils.lerp(c.lighting.sky, 0.95, travel)
    sun.intensity = T.MathUtils.lerp(c.lighting.sun, 0.12, travel)
    sun.position.x = -4.25 + (c.effects.shadows ? 0.085 * Math.sin(t * 0.56) : 0)
    animate(t, m.light, m.open, flames, sways, m.quiet)
  }
  return {
    update,
    dispose() {
      scene.remove(title.root, sunset)
      scene.environment = null
      env.dispose()
      sun.shadow.dispose()
      scene.traverse((obj) => {
        if (obj instanceof T.InstancedMesh) obj.dispose()
      })
      scene.remove(air, outside, lawn, sun, sky, ...candles)
      s.release()
    },
  }
}
function World(props: Props) {
  const { gl, scene, invalidate } = useThree()
  const world = useRef<ReturnType<typeof createWorld> | null>(null)
  const frames = useRef(0)
  useLayoutEffect(() => {
    const canvas = gl.domElement
    canvas.addEventListener('webglcontextlost', props.fail)
    world.current = createWorld(gl, scene)
    frames.current = 0
    invalidate()
    return () => {
      canvas.removeEventListener('webglcontextlost', props.fail)
      world.current?.dispose()
      world.current = null
    }
  }, [gl, scene, props.fail, invalidate])
  useLayoutEffect(() => {
    if (props.active) invalidate()
  }, [props.active, invalidate])
  useFrame(({ camera, size, clock }, delta) => {
    world.current?.update(
      camera as T.PerspectiveCamera,
      size.width,
      size.height,
      props.motion.quiet ? 0 : clock.elapsedTime,
      delta,
      props,
    )
    if (++frames.current === 2) props.ready()
    // Only render two warmup frames behind the intro. Resume the same canvas at handoff.
    if (props.active || frames.current < 2) invalidate()
  })
  return null
}
export default function Venue(props: Props) {
  return (
    <Canvas
      frameloop="demand"
      shadows={c.effects.shadows ? 'percentage' : false}
      dpr={Math.min(devicePixelRatio, mobile ? c.mobile.maxDpr : 1.65)}
      gl={{
        antialias: true,
        toneMapping: T.ACESFilmicToneMapping,
        toneMappingExposure: c.lighting.exposure,
      }}
      camera={{ near: 0.09, far: 140 }}
      onCreated={({ scene }) => {
        scene.background = new T.Color('#f3e2ca')
        scene.fog = new T.FogExp2('#f5d5ae', 0.018)
      }}
    >
      <World {...props} />
    </Canvas>
  )
}
