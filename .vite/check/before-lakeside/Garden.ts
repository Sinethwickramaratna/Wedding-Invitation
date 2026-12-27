import * as T from 'three'
import { Builder, Studio, seeded, type XYZ } from './studio'
import { Florist } from './botanical'
import { coast } from './Coast'

export interface Flame {
  mesh: T.Mesh
  phase: number
}
function candle(b: Builder, flames: Flame[], x: number, y: number, z: number, r: number, h: number) {
  const s = b.s
  b.put(s.rod, s.wax, [x, y + h * 0.5, z], [r, h, r])
  b.link([x, y + h, z], [x, y + h + 0.018, z], 0.0025, s.copper)
  const m = s.mat(
    new T.MeshStandardMaterial({
      color: '#ffe6a3',
      emissive: '#ffc75c',
      emissiveIntensity: 1.6,
      toneMapped: false,
    }),
  )
  const g = s.geo(
    new T.LatheGeometry(
      [
        [0.0001, 0],
        [0.011, 0.009],
        [0.015, 0.023],
        [0.01, 0.039],
        [0.0004, 0.066],
      ].map((p) => new T.Vector2(...p)),
      10,
    ),
  )
  const flame = new T.Mesh(g, m)
  flame.position.set(x, y + h + 0.009, z)
  b.group.add(flame)
  flames.push({ mesh: flame, phase: flames.length * 2.399 })
}
export function lanterns(s: Studio, root: T.Group, flames: Flame[]) {
  const b = new Builder(s, root)
  for (const side of [-1, 1]) {
    for (const [x, y, z, r, h] of [
      [2.32, 0.12, 0.76, 0.155, 0.59],
      [1.53, 0.12, 0.83, 0.105, 0.38],
      [2.06, 0.06, 1.18, 0.121, 0.43],
    ]) {
      const xx = x * side
      b.shadow(xx, y, z, r * 3.8, r * 3.4)
      b.box(s.copper, [xx, y + 0.025, z], [r * 2.15, 0.05, r * 2.15])
      b.box(s.gold, [xx, y + 0.057, z], [r * 2.05, 0.018, r * 2.05])
      b.box(s.glass, [xx, y + h / 2, z], [r * 1.95, h - 0.07, r * 1.95])
      for (const i of [-1, 1])
        for (const j of [-1, 1]) {
          b.box(s.brass, [xx + i * r, y + h / 2, z + j * r], [0.016, h, 0.016])
          b.link(
            [xx + i * r, y + h, z + j * r],
            [xx + i * r * 0.32, y + h + r * 0.61, z + j * r * 0.32],
            0.011,
            s.gold,
          )
        }
      b.box(s.gold, [xx, y + h, z], [r * 2.18, 0.028, r * 2.18])
      const cap = s.geo(new T.CylinderGeometry(r * 0.44, r * 1.51, r * 0.68, 4))
      b.put(cap, s.brass, [xx, y + h + r * 0.34, z], [1, 1, 1], [0, Math.PI * 0.25, 0])
      b.put(s.ring, s.gold, [xx, y + h + r * 0.95, z], [r * 0.28, r * 0.38, r * 0.35])
      b.put(s.plane, s.radiance, [xx, y + 0.1 + h * 0.51, z + 0.025], [0.48, 0.62, 1])
      candle(b, flames, xx, y + 0.065, z, r * 0.47, h * 0.51)
    }
  }
  b.flush()
}

// Two spans at different depths, each with its own sag and drop lengths.
function festoon(b: Builder) {
  const { s } = b
  const random = seeded(992)
  const cord = s.standard('#55412e', 0.7, 0.15)
  const lamp = s.geo(
    new T.LatheGeometry(
      [
        [0, -0.144],
        [0.034, -0.134],
        [0.054, -0.108],
        [0.056, -0.077],
        [0.047, -0.053],
        [0.028, -0.023],
        [0.027, 0.002],
      ].map(([r, h]) => new T.Vector2(r, h)),
      12,
    ),
  )
  const halo = s.mat(s.radiance.clone())
  halo.opacity = 0.63
  for (const [depth, height, offset, tension, skew, spacing] of [
    [-16.6, 6.46, -1.3, 42, -0.088, 0.82],
    [-21, 6.58, 0.9, 51, 0.085, 0.75],
  ]) {
    const at = (x: number): XYZ => [
      x,
      height + tension * (Math.cosh((x - offset) / tension) - 1),
      depth + x * skew,
    ]
    b.tube(
      Array.from({ length: 41 }, (_, i) => at(i - 20)),
      0.014,
      cord,
      52,
    )
    const count = Math.floor(19.5 / spacing)
    for (let i = -count; i <= count; i++) {
      const [x, y, z] = at(i * spacing + offset * 0.19)
      const length = 0.09 + 0.13 * random()
      const bottom = y - length
      b.link([x, y, z], [x, bottom, z], 0.009, cord)
      b.put(s.rod, s.copper, [x, bottom + 0.031, z], [0.034, 0.084, 0.034])
      b.put(s.rod, s.brass, [x, bottom - 0.008, z], [0.039, 0.023, 0.039])
      b.put(lamp, s.glow, [x, bottom, z])
      const glow = 0.68 + random() * 0.23
      b.put(s.plane, halo, [x, bottom - 0.085, z + 0.064], [glow, glow, 1])
    }
  }
}

export function garden(
  s: Studio,
  root: T.Group,
  florist: Florist,
  flames: Flame[],
  landscape: T.Texture<HTMLImageElement>,
  turf: T.Texture,
) {
  const b = new Builder(s, root)
  const floor = 0.18
  const frameCoast = coast(s, root, landscape, turf, floor)
  const random = seeded(514)
  festoon(b)
  const hurricane = s.geo(new T.CylinderGeometry(0.091, 0.091, 0.355, 24, 1, true))
  const rim = s.geo(new T.TorusGeometry(0.091, 0.003, 5, 24))
  const glass = s.mat(
    new T.MeshStandardMaterial({
      color: '#ffdfb9',
      transparent: true,
      opacity: 0.1,
      roughness: 0.17,
      depthWrite: false,
    }),
  )
  // Thin glass catches the sunset most strongly at grazing angles.
  glass.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      float fresnel=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
      diffuseColor.a=.084+.47*fresnel;
      outgoingLight+=vec3(.9,.58,.23)*fresnel+vec3(.26,.13,.04);
      #include <opaque_fragment>
    `,
    )
  }
  const petal = s.geo(new T.CircleGeometry(1, 7))
  const blush = s.standard('#e7aa94')
  const ivory = s.standard('#f7dcc1')
  // A few short, sunlit blades break up the clean edges of the brass bases.
  const blades = s.geo(new T.BufferGeometry())
  const vertices: number[] = [],
    tones: number[] = []
  const rnd = seeded(763)
  for (let i = 0; i < 8; i++) {
    const x = rnd() - 0.5,
      z = rnd() - 0.5
    vertices.push(
      x - 0.046,
      0,
      z,
      x + 0.046,
      0,
      z,
      x + 0.4 * (rnd() - 0.5),
      0.43 + 0.57 * rnd(),
      z + 0.24,
    )
    tones.push(0.027, 0.02, 0.003, 0.027, 0.02, 0.003, 0.12 + rnd() * 0.09, 0.11, 0.018)
  }
  blades.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  blades.setAttribute('color', new T.Float32BufferAttribute(tones, 3))
  const tips = s.mat(
    new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, toneMapped: false }),
  )
  function tufts(builder: Builder, x: number, z: number, rx: number, rz: number, n: number) {
    for (let j = 0; j < n; j++) {
      const angle = (2 * Math.PI * (j + rnd())) / n
      const offset = 0.95 + rnd() * 0.21
      const height = 0.015 + rnd() * 0.031
      builder.put(
        blades,
        tips,
        [x + rx * offset * Math.sin(angle), floor, z + rz * offset * Math.cos(angle)],
        [0.065, height, 0.044],
        [0, rnd() * Math.PI, 0],
      )
    }
  }
  // The setting sun throws the shadows forward and a little to the left.
  // Group these with each border so its mobile framing also moves the shade.
  const shade = s.mat(s.contact.clone())
  shade.color.set('#392b1f')
  shade.opacity = 0.56
  function cast(builder: Builder, x: number, z: number, width: number, length: number) {
    builder.put(
      s.plane,
      shade,
      [x - 0.126 * length, floor + 0.002, z + 0.41 * length],
      [width, length * 1.85, 1],
      [-Math.PI / 2, 0, -0.29],
    )
  }
  const borders: T.Group[] = []
  for (const side of [-1, 1]) {
    const pivot = new T.Group()
    pivot.position.z = -5.25
    root.add(pivot)
    borders.push(pivot)
    const border = new Builder(s, pivot, [0, 0, -pivot.position.z])
    // Separate the two beds closest to the doors. Their tighter bounding
    // volumes allow the renderer to skip them when the camera passes.
    const near = new Builder(s, border.group)
    for (const [x, z, r] of [
      [1.82, -5.25, 0.9],
      [1.97, -7.65, 0.85],
      [2.07, -9.63, 0.98],
      [2.66, -10.97, 0.9],
      [3.74, -12.32, 0.97],
    ]) {
      const xx = side * (x + (random() - 0.5) * 0.26)
      border.shadow(xx, floor, z, r * 3.05, r * 2.22)
      cast(border, xx, z, r * 1.86, r * 1.6)
      border.put(s.plane, shade, [xx, floor + 0.002, z], [r * 2.1, r * 1.63, 1], [-Math.PI / 2, 0, 0])
      for (let j = 0; j < 7; j++) {
        const xOffset = (j - 3) * 0.175 * r
        cast(border, xx + xOffset, z + 0.18 * r, r * 0.56, r * (0.52 + rnd() * 0.54))
      }
      tufts(border, xx, z, 0.61 * r, 0.48 * r, 49)
      florist.bed(z > -9 ? near : border, [xx, floor, z], r, side)
    }
    for (const [x, z] of [
      [1.12, -5.6],
      [1.56, -8.25],
      [1.23, -9.53],
      [2.59, -12.18],
    ]) {
      border.shadow(side * x, floor, z, 1.1, 0.91)
      border.pool(side * x, floor, z + 0.04, 0.56, 0.42)
      for (const [dx, dz, h] of [
        [0, 0, 0.23],
        [0.21, 0.12, 0.16],
        [0.26, -0.15, 0.31],
      ]) {
        const cx = side * (x + dx),
          cz = z + dz
        border.shadow(cx, floor, cz, 0.37, 0.34)
        border.shadow(cx, floor, cz, 0.25, 0.26)
        cast(border, cx, cz, 0.23, h * 2.2)
        tufts(border, cx, cz, 0.102, 0.102, 11)
        border.put(hurricane, glass, [cx, floor + 0.18, cz])
        border.put(rim, s.gold, [cx, floor + 0.355, cz], [1, 1, 1], [Math.PI / 2, 0, 0])
        border.put(s.rod, s.brass, [cx, floor + 0.009, cz], [0.093, 0.018, 0.093])
        candle(border, flames, cx, floor + 0.018, cz, 0.064, h)
        border.put(s.plane, s.radiance, [cx, floor + 0.046 + h, cz + 0.11], [0.36, 0.49, 1])
      }
    }
    near.flush()
    border.flush()
    for (let i = 0; i < 95; i++) {
      const x = side * (0.3 + Math.sqrt(random()) * 1.38),
        z = -1.6 - random() * 11.5
      const r = 0.012 + random() * 0.018
      b.put(
        petal,
        random() < 0.46 ? blush : ivory,
        [x, floor + 0.009, z],
        [r, r * 0.74, 1],
        [-1.5 + random() * 0.2, 0, random() * Math.PI],
      )
    }
  }
  b.flush()
  return (aspect: number, portrait: number, showBorders: boolean) => {
    for (const border of borders) border.visible = showBorders
    frameCoast(aspect, portrait)
    // Narrow the aisle on phones without changing the props' sizes or their contact shadows.
    const angle = 0.12 * T.MathUtils.smoothstep(0.78 - aspect, 0, 0.31)
    borders[0].rotation.y = -angle
    borders[1].rotation.y = angle
  }
}
