import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

export async function createPalace(canvas: HTMLCanvasElement, mobile: boolean) {
  const asset = mobile ? 'palace-mobile.glb' : 'palace-web.glb'
  const { scene } = await new GLTFLoader().loadAsync(import.meta.env.BASE_URL + 'models/' + asset)
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true })
  const camera = new T.PerspectiveCamera(31, 1, .5, 400)
  const materials = new Set<T.MeshBasicMaterial>()
  const surfaces: { geometry: T.BufferGeometry, day: T.BufferAttribute, night: T.BufferAttribute }[] = []
  scene.traverse(o => {
    if (!(o instanceof T.Mesh)) return
    materials.add(o.material)
    const geometry = o.geometry
    surfaces.push({ geometry, day: geometry.getAttribute('color'), night: geometry.getAttribute('_night') })
  })

  // Soft light around the inset stair lamps in a single draw call.
  const lights = new T.BufferGeometry()
  const points = []
  for (let i = 0; i < 16; ++i) {
    for (const side of [-1,1]) points.push(side * (3.74 + i * .096), 4.025 - i * .26, 4.31 + i * .39)
  }
  lights.setAttribute('position', new T.Float32BufferAttribute(points,3))
  const glow = new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    uniforms: { size: {value: 1} },
    vertexShader: `uniform float size;
      void main(){
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
        gl_PointSize = size / gl_Position.w;
      }`,
    fragmentShader: `void main(){
      float r = length(gl_PointCoord - .5);
      gl_FragColor = vec4(1.,.53,.12, .76 * exp(-r*10.) + .16 * exp(-r*4.));
    }`,
  })
  const bulbs = new T.Points(lights, glow)
  scene.add(bulbs)
  bulbs.visible = false

  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const startAngle = Math.PI * .37
  let angle = motion.matches ? 0 : startAngle
  let pending = !motion.matches, running = false, elapsed = 0, previous = 0
  let frame = 0, width = 0, height = 0
  const threshold = mobile ? .8 : .48
  const reveal = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.intersectionRatio === 0) {
        resetIntro()
      } else if (pending && !running && entry.intersectionRatio >= threshold) {
        running = true
        previous = 0
        request()
      }
    }
  }, { root: canvas.closest('.aisle'), threshold: [0, .001, threshold] })
  reveal.observe(canvas)
  function setZoom(value: number) {
    camera.zoom = T.MathUtils.clamp(value, .75, 2.5)
    camera.updateProjectionMatrix()
    glow.uniforms.size.value = canvas.height * 2.45 * camera.zoom
    request()
  }
  function resetIntro() {
    pending = !motion.matches
    running = false
    elapsed = previous = 0
    angle = pending ? startAngle : 0
    setZoom(1)
  }
  function cancelIntro() {
    pending = false
    running = false
  }
  function finishIntro() {
    if (!pending) return
    cancelIntro()
    angle = 0
    request()
  }
  motion.addEventListener('change', finishIntro)
  const corner = new T.Vector3()
  function render(now: number) {
    frame = 0
    if (!width || !height || renderer.getContext().isContextLost()) return
    if (running) {
      // Count displayed frames. A shader compile or a backgrounded tab must
      // not jump straight to the final camera position.
      if (previous) elapsed += Math.min(50, now - previous)
      previous = now
      const t = Math.min(1, elapsed / 1950)
      angle = startAngle * (1 - t * t * (3 - 2 * t))
      if (t < 1) request()
      else cancelIntro()
    }
    const x = Math.sin(angle), z = Math.cos(angle)
    // Fit the full footprint, including both corners on diagonal views.
    const radius = 24
    const target = 5.9 - .85 * Math.abs(2*x*z)
    camera.position.set(x * radius, 8.2 + 2.7 * Math.abs(x), z * radius - .6)
    camera.lookAt(0, target, -.6)
    // Check the projected terrace corners and roof ridge in camera space.
    // Back up along the optical axis if any point would leave the frame.
    camera.updateMatrixWorld()
    let retreat = 0
    const slope = Math.tan(T.MathUtils.degToRad(camera.fov / 2)) * .984
    for (const side of [-1,1]) {
      for (const end of [-1,1]) {
        corner.set(side * 10.35, 0, end > 0 ? 10.7 : -12.1).applyMatrix4(camera.matrixWorldInverse)
        retreat = Math.max(retreat, corner.z + Math.max(Math.abs(corner.x)/camera.aspect, -corner.y)/slope)
        corner.set(side*9.22,11.47,end > 0 ? .41 : -12.42).applyMatrix4(camera.matrixWorldInverse)
        retreat = Math.max(retreat, corner.z + Math.max(Math.abs(corner.x)/camera.aspect, corner.y)/slope)
      }
      corner.set(side*9.14,0,10.96).applyMatrix4(camera.matrixWorldInverse)
      retreat = Math.max(retreat, corner.z - corner.y/slope)
      corner.set(side*9.85,1.45,11.35).applyMatrix4(camera.matrixWorldInverse)
      retreat = Math.max(retreat, corner.z + Math.abs(corner.x)/(camera.aspect*slope))
      corner.set(0,14.8,side*4.6).applyMatrix4(camera.matrixWorldInverse)
      retreat = Math.max(retreat, corner.z + corner.y/slope)
      corner.set(side*5.75,13.1,4.7).applyMatrix4(camera.matrixWorldInverse)
      retreat = Math.max(retreat, corner.z + corner.y/slope)
    }
    camera.translateZ(retreat)
    renderer.render(scene,camera)
  }
  function request() {
    if (!frame) frame = requestAnimationFrame(render)
  }
  function resize() {
    width = canvas.clientWidth
    height = canvas.clientHeight
    if (!width || !height) return
    const budget = mobile ? 300000 : 1100000
    const ratio = Math.min(devicePixelRatio, mobile ? 1.35 : 1.75, Math.sqrt(budget / (width * height)))
    const w = Math.round(width * ratio), h = Math.round(height * ratio)
    if (canvas.width !== w || canvas.height !== h) renderer.setSize(w, h, false)
    camera.aspect = width / height
    // A longer lens on tall phones keeps the facade prominent above the
    // steps. On wide screens a closer perspective fills the extra width.
    camera.fov = T.MathUtils.lerp(22, 42, T.MathUtils.smoothstep(camera.aspect, .9, 1.85))
    setZoom(camera.zoom)
  }
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  resize()
  return {
    lighting(night: boolean) {
      for (const s of surfaces) s.geometry.setAttribute('color', night ? s.night : s.day)
      bulbs.visible = night
      request()
    },
    rotate(delta: number) {
      cancelIntro()
      angle = (angle + delta) % (2 * Math.PI)
      request()
    },
    zoom(factor: number) {
      cancelIntro()
      setZoom(camera.zoom * factor)
    },
    reset() {
      cancelIntro()
      angle = 0
      setZoom(1)
    },
    restore: resize,
    dispose() {
      cancelIntro()
      reveal.disconnect()
      motion.removeEventListener('change', finishIntro)
      observer.disconnect()
      cancelAnimationFrame(frame)
      for (const {geometry,day} of surfaces) {
        geometry.setAttribute('color',day)
        geometry.dispose()
      }
      lights.dispose()
      glow.dispose()
      for (const material of materials) {
        material.map?.dispose()
        material.dispose()
      }
      renderer.dispose()
    },
  }
}
