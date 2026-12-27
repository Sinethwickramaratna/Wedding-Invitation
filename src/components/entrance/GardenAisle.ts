import * as T from 'three'
import { gardenLight } from './gardenTime'
import { petalGeometry } from './ambience'
import { Studio, canvasMap, seeded } from './studio'

// Pixel rectangles of the two rose bushes and two groups of glass hurricanes.
const crops = [
  [0, 106, 606, 538],
  [612, 80, 1261, 536],
  [54, 670, 587, 1232],
  [730, 737, 1120, 1226],
]

export function gardenAisle(s: Studio, flowers: T.Texture<HTMLImageElement>) {
  const root = new T.Group()
  const night = gardenLight === 'night'
  const random = seeded(824)
  const pose = new T.Object3D()
  const count = 3460
  const petals = new T.InstancedMesh(
    petalGeometry(s),
    s.mat(new T.MeshBasicMaterial({
      vertexColors: true, transparent: true, depthWrite: false, toneMapped: false,
    })),
    count,
  )
  const colors = ['#ffd5bf', '#f78884', '#fff0d0', '#dc5560', '#ffb4a9', '#d54558']
  const trail = Array.from({ length: count }, (_, i) => {
    const d = 0.52 + random() * 16.5
    const side = i % 2 ? 1 : -1
    // Feather the two loose borders into the center and thin them at both ends.
    const spread = random() + random() + random() - 1.5
    const border = .89 + .07 * Math.sin(d * 1.67 + side) + spread * .29
    const x = side * (random() < .65 ? border : random() * 1.19)
    const fade = T.MathUtils.smoothstep(d, .52, 3.4) * (1 - T.MathUtils.smoothstep(d, 13, 17.1))
    const size = (.028 + random() * .045) * (.25 + .75 * Math.sqrt(fade))
    const shade = .48 + .40 * random() + .12 * Math.sin(d * 2.2 + x * 3)
    petals.setColorAt(i, new T.Color(colors[Math.floor(random() * colors.length)]).multiplyScalar(shade * (night ? 1 - .12 * T.MathUtils.smoothstep(d, 1, 6) : 1)))
    return { x, d, size, angle: random() * Math.PI * 2, curl: random() * .45 }
  })
  const contact = s.tex(canvasMap(64, (ctx) => {
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
    g.addColorStop(0, '#151004b8')
    g.addColorStop(.44, '#21180374')
    g.addColorStop(1, '#20110400')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 64, 64)
  }))
  const beds = [
    // Depth, lateral distance and width on phone, then on wide screens.
    [7.61, .96, .78, 2.45, 1.63],
    [10.33, 1.36, .85, 4.57, 1.61],
    [14.17, 2.26, 1.27, 5.22, 1.86],
    [18.71, 3.14, 1.62, 8.45, 2.36],
  ]
  const lights = [
    [7.39, .63, .20, 1.56, .37],
    [9.26, .93, .19, 1.75, .29],
    [11.94, 1.29, .25, 3.29, .42],
    [15.61, 2.04, .26, 4.62, .35],
  ]
  const cutouts = crops.map(([l, t, r, b]) => {
    const plane = s.geo(new T.PlaneGeometry(1, (b - t) / (r - l)))
    // Sink the lowest leaves and glass rims slightly into the grass.
    plane.translate(0, ((b - t) / (r - l)) * (t < 600 ? .475 : .46), 0)
    const uv = plane.attributes.uv
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, (l + uv.getX(i) * (r - l)) / flowers.image.naturalWidth,
        1 - (b - uv.getY(i) * (b - t)) / flowers.image.naturalHeight)
    }
    return plane
  })
  // Feather only the lowest leaves into the grass, and warm the glass
  // around the burning wicks without brightening the entire cluster.
  const surface = s.mat(new T.ShaderMaterial({
    uniforms: { atlas: { value: flowers }, night: { value: night ? 1 : 0 } },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec2 st;
      varying vec2 local;
      void main(){
        st=uv;
        local=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 st;
      varying vec2 local;
      uniform sampler2D atlas;
      uniform float night;
      void main(){
        vec4 flower=texture2D(atlas,st);
        float bush=step(.5,st.y);
        float base=smoothstep(0.,mix(.045,.094,bush),local.y);
        flower.a*=base;
        flower.rgb*=mix(.45,1.,smoothstep(0.,.24,local.y));
        flower.rgb*=mix(vec3(1.),vec3(.92,.89,1.),night*bush);
        flower.rgb+=vec3(.17,.066,.009)*(1.-bush)*smoothstep(.14,.7,flower.r);
        gl_FragColor=flower;
        #include <colorspace_fragment>
      }`,
  }))
  // Reuse the contact shadow's soft alpha for warm pools on the lawn.
  const candlelight = s.mat(new T.MeshBasicMaterial({
    map: contact, color: new T.Color(7, 3.2, .72), blending: T.AdditiveBlending,
    transparent: true, depthWrite: false, toneMapped: false, opacity: .36,
  }))
  const items = [...beds, ...lights].flatMap(([d, x, w, wideX, wideW], index) =>
    [-1, 1].map((side, i) => {
      const rose = index < beds.length
      const style = (index + i + Math.floor(index / 2)) % 2 + (rose ? 0 : 2)
      const item = new T.Mesh(cutouts[style], surface)
      const distance = d + (random() - .5) * .42
      item.renderOrder = 3
      root.add(item)
      const glow = night && !rose ? new T.Mesh(s.plane, candlelight) : null
      if (glow) {
        glow.rotation.x = -Math.PI / 2
        glow.renderOrder = 2
        root.add(glow)
      }
      return { item, glow, distance, side, x, w, wideX, wideW, scale: .94 + random() * .12, rose }
    }),
  )
  const shadows = new T.InstancedMesh(
    s.plane,
    s.mat(new T.MeshBasicMaterial({
      map: contact, transparent: true, depthWrite: false, toneMapped: false,
    })),
    count + items.length * 2,
  )
  shadows.renderOrder = 0
  petals.renderOrder = 1
  root.add(shadows, petals)
  function shade(i: number, x: number, d: number, w: number, h: number) {
    pose.position.set(x, .002, -d)
    pose.rotation.set(-Math.PI / 2, 0, 0)
    pose.scale.set(w, h, 1)
    pose.updateMatrix()
    shadows.setMatrixAt(i, pose.matrix)
  }
  let lastAspect = 0
  function update(aspect: number, floorY: number, visible: boolean) {
    root.visible = visible
    root.position.y = floorY
    if (aspect === lastAspect || !root.visible) return
    lastAspect = aspect
    const spread = T.MathUtils.clamp((aspect - .46) / 1.2, -.07, 1.34)
    const fit = (phone: number, wide: number) => T.MathUtils.lerp(phone, wide, spread)
    trail.forEach(({ x, d, size, angle, curl }, i) => {
      const offset = x * fit(.44, 1.09)
      const length = size * fit(.79, 1)
      pose.position.set(offset, .004 + length * curl * .3, -d)
      pose.rotation.set(-Math.PI / 2 + curl, 0, angle)
      pose.scale.setScalar(length)
      pose.updateMatrix()
      petals.setMatrixAt(i, pose.matrix)
      shade(i, offset + length * .12, d - .005, length * 1.43, length * 1.32)
    })
    items.forEach(({ item, glow, x, w, wideX, wideW, distance, side, scale, rose }, i) => {
      // Keep the distant rows clear of the names on tablet-shaped views.
      const extra = distance > 11 ? .24 * Math.max(0, 1 - Math.abs(aspect - .86) / .38) : 0
      const offset = side * (fit(x, wideX) + extra)
      const width = fit(w, wideW) * scale
      item.position.set(offset, 0, -distance)
      item.scale.setScalar(width)
      if (glow) {
        glow.position.set(offset, .005, -distance)
        glow.scale.set(width * 4, width * 3.4, 1)
      }
      shade(count + 2*i, offset, distance, width * 1.36, width * (rose ? .45 : .81))
      shade(count + 2*i + 1, offset + width * .38, distance - width * .12, width * 1.65, width * .41)
    })
    for (const mesh of [petals, shadows]) {
      mesh.instanceMatrix.needsUpdate = true
      mesh.computeBoundingSphere()
    }
  }
  return {
    root, update,
    dispose() {
      petals.dispose()
      shadows.dispose()
    },
  }
}
