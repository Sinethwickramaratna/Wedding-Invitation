import * as T from 'three'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useLayoutEffect, useRef } from 'react'
import { entranceConfig as c } from '../../config/entranceConfig'
import { Studio } from './studio'
import { entrance } from './architecture'
import { gardenAisle } from './GardenAisle'
import { garden } from './Garden'
import { atmosphere } from './ambience'
import { invitation } from './Invitation'
import villa from '../../assets/entrance/villa-wide.webp'
import villaTall from '../../assets/entrance/villa-portrait.webp'
import { gardenLight } from './gardenTime'
import day from '../../assets/entrance/lanka/day-panorama.webp'
import golden from '../../assets/entrance/lanka/golden-panorama.webp'
import night from '../../assets/entrance/lanka/night-panorama.webp'
import dayPhone from '../../assets/entrance/lanka/day-phone.webp'
import goldenPhone from '../../assets/entrance/lanka/golden-phone.webp'
import nightPhone from '../../assets/entrance/lanka/night-phone.webp'
import meadow from '../../assets/entrance/meadow.webp'
import paving from '../../assets/entrance/travertine.webp'
import turf from '../../assets/entrance/turf.webp'
import flowers from '../../assets/entrance/aisle-flowers.webp'

const mobile =
  matchMedia('(pointer:coarse)').matches || innerWidth < 800 || navigator.hardwareConcurrency <= 4
const [panorama, phone] = {
  day: [day, dayPhone],
  golden: [golden, goldenPhone],
  night: [night, nightPhone],
}[gardenLight]
const preferPortrait = innerWidth / innerHeight < 0.85
function preload(url: string, priority = true) {
  const image = new Image()
  image.fetchPriority = priority ? 'high' : 'low'
  image.src = url
  return image
}
const images = {
  villa: preload(villa, !preferPortrait),
  villaTall: preload(villaTall, preferPortrait),
  panorama: preload(panorama, !preferPortrait),
  phone: preload(phone, preferPortrait),
  meadow: preload(meadow),
  paving: preload(paving),
  turf: preload(turf),
  flowers: preload(flowers),
}
// Decode before the first frame so textures never swap in place.
export const decoded = Promise.all(Object.values(images).map((image) => image.decode()))
interface Props {
  active: boolean
  wake: { current: () => void }
  motion: {
    covered: boolean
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
function createWorld(scene: T.Scene) {
  const s = new Studio()
  const stone = s.photo(images.paving)
  stone.wrapT = T.MirroredRepeatWrapping
  const grass = s.photo(images.turf)
  grass.wrapT = T.MirroredRepeatWrapping
  const aisle = gardenAisle(s, s.photo(images.flowers))
  scene.add(aisle.root)
  const lake = garden(s, images, grass)
  scene.add(lake.view)
  const doors = [false, true].map((portrait) => {
    const door = entrance(s, portrait ? images.villaTall : images.villa, portrait, stone)
    scene.add(door.root)
    return door
  })
  const title = invitation(s, scene)
  const air = new T.Group()
  const animate = atmosphere(s, air, mobile)
  const sun = new T.DirectionalLight('#ffe6c2', 2.15)
  sun.position.set(-3, 5, 4)
  const sky = new T.HemisphereLight('#ffeeda', '#deb395', 1.12)
  scene.add(sun, sky, air)
  let scroll = 0
  function update(
    camera: T.PerspectiveCamera,
    width: number,
    height: number,
    t: number,
    delta: number,
    { active: playing, motion: m, buttons }: Props,
  ) {
    const aspect = width / height
    const active = aspect < 0.85 ? 1 : 0
    const door = doors[active]
    doors[1 - active].root.visible = false
    camera.aspect = aspect
    camera.fov = c.camera.fov
    camera.updateProjectionMatrix()
    const start = door.distance(aspect, camera.fov)
    scroll = m.quiet || mobile ? m.scroll : T.MathUtils.damp(scroll, m.scroll, c.terrace.damping, delta)
    const advance = m.quiet ? 0 : T.MathUtils.smoothstep(scroll, 0, 1)
    // The taller portrait framing starts higher. Follow the same eased path
    // on both axes so the shoreline never reverses direction mid-step.
    const descent = active === 1 ? m.travel : T.MathUtils.smoothstep(m.travel, 0, 0.77)
    const eye = (door.floorY + 1.64) * descent
    camera.position.set(
      0,
      eye,
      T.MathUtils.lerp(start, c.camera.endZ, m.travel) + (c.terrace.endZ - c.camera.endZ) * advance,
    )
    camera.updateMatrixWorld()
    door.root.visible = camera.position.z > c.camera.endZ
    if (door.root.visible)
      door.update(camera, start, width, height, t, m.open, m.unlock, m.hover, buttons)
    lake.view.position.y = door.floorY
    lake.update(camera, active === 1, t, m.light, m.travel, advance)
    // Warm the aisle shaders behind the intro, before the first door movement.
    aisle.update(aspect, door.floorY, !playing || !m.idle || m.open > 0)
    title.update(camera, m.travel, scroll, t, m.quiet)
    air.visible = m.open < 1
    if (air.visible) animate(t, m.open, m.quiet)
  }
  return {
    update,
    dispose() {
      for (const door of doors) scene.remove(door.root)
      scene.remove(lake.view)
      scene.remove(aisle.root)
      aisle.dispose()
      air.traverse((obj) => {
        if (obj instanceof T.InstancedMesh) obj.dispose()
      })
      scene.remove(air, sky, sun, title.root)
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
    world.current = createWorld(scene)
    frames.current = 0
    invalidate()
    return () => {
      canvas.removeEventListener('webglcontextlost', props.fail)
      world.current?.dispose()
      world.current = null
    }
  }, [gl, scene, props.fail, invalidate])
  useLayoutEffect(() => {
    props.wake.current = invalidate
    if (props.active) invalidate()
  }, [props.active, props.wake, invalidate])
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
    if ((props.active && !props.motion.covered) || frames.current < 2) invalidate()
  })
  return null
}
export default function Venue(props: Props) {
  return (
    <Canvas
      frameloop="demand"
      dpr={Math.min(devicePixelRatio, mobile ? c.mobile.maxDpr : 2)}
      gl={{
        antialias: true,
        toneMapping: T.ACESFilmicToneMapping,
        toneMappingExposure: 0.95,
      }}
      camera={{ near: 0.025, far: 140 }}
      onCreated={({ scene }) => {
        scene.background = new T.Color('#f3e2ca')
      }}
    >
      <World {...props} />
    </Canvas>
  )
}
