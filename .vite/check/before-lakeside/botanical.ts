import * as T from 'three'
import { Builder, Studio, seeded, type XYZ } from './studio'

// Cupped, overlapping petals spiral out from a tight garden-rose centre.
function blossom(rows: number) {
  const colors: number[] = [],
    vertices: number[] = [],
    indices: number[] = []
  for (let layer = 0; layer < 4; layer++) {
    const count = [3, 4, 5, 6][layer]
    for (let petal = 0; petal < count; petal++) {
      const center = (2 * Math.PI * petal) / count + layer * 2.4
      const start = vertices.length / 3
      for (let h = 0; h <= rows; h++)
        for (let w = 0; w <= 4; w++) {
          const y = h / rows,
            u = w / 2 - 1,
            scallop = 1 - u * u
          // All whorls close at the calyx, flare outwards and curl at the rim.
          const curl = Math.sin(y * Math.PI * 0.71)
          const radius =
            (0.14 + layer * 0.211) * curl +
            y * y * (0.035 + 0.055 * layer) * (0.46 + 0.64 * scallop) +
            u * y * 0.054
          const a = center + u * (Math.PI / count) * (1.18 + 0.36 * y) + 0.38 * (1 - y)
          const brightness = (0.21 + 0.89 * y) * (0.66 + 0.34 * scallop) * (0.8 + layer * 0.072)
          colors.push(brightness, brightness * (0.7 + 0.3 * y), brightness * (0.57 + 0.43 * y))
          vertices.push(
            Math.cos(a) * radius,
            Math.sin(a) * radius,
            -0.35 +
              y * (0.91 - 0.085 * layer + 0.155 * scallop) +
              0.045 * Math.sin(a * 9) * y +
              0.09 * u * y,
          )
          if (h < rows && w < 4) {
            const k = start + h * 5 + w
            indices.push(k, k + 5, k + 1, k + 1, k + 5, k + 6)
          }
        }
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}
function leaf(round: boolean, segments: number) {
  const pos: number[] = [],
    idx: number[] = []
  for (let row = 0; row <= segments; row++) {
    const t = row / segments
    const width = Math.pow(Math.sin(Math.PI * t), round ? 0.55 : 0.95) * (round ? 0.37 : 0.22) + 0.002
    pos.push(-width, t, 0.12 * t * t, 0, t, 0.12 * t * t + 0.14 * width, width, t, 0.12 * t * t)
    if (row < segments) {
      const k = row * 3
      idx.push(k, k + 1, k + 3, k + 1, k + 4, k + 3, k + 1, k + 2, k + 4, k + 2, k + 5, k + 4)
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}
export class Florist {
  private filler: T.BufferGeometry
  private rose: T.BufferGeometry
  private ivory: T.MeshStandardMaterial
  private gardenPetals: T.MeshStandardMaterial[]
  private leaf: T.BufferGeometry[]
  private petals: T.MeshStandardMaterial[]
  private greens: T.MeshStandardMaterial[]
  readonly rand = seeded(3421)
  readonly bouquet: T.MeshBasicMaterial
  constructor(
    readonly s: Studio,
    mobile: boolean,
    blooms: T.Texture,
  ) {
    this.bouquet = s.mat(
      new T.MeshBasicMaterial({
        map: blooms,
        color: '#fff8f4',
        alphaTest: 0.45,
        side: T.DoubleSide,
        toneMapped: false,
      }),
    )
    const segments = mobile ? 3 : 5
    this.ivory = s.standard('#ffecd1', 0.75)
    this.filler = mobile ? s.geo(new T.IcosahedronGeometry(1, 0)) : s.sphere
    this.rose = s.geo(blossom(mobile ? 2 : 3))
    this.leaf = [s.geo(leaf(false, segments)), s.geo(leaf(true, segments))]
    this.petals = ['#fff6e6', '#f4dcc8', '#e8b9b5', '#dca29a', '#f7e2d8'].map((color) =>
      s.standard(color, 0.79),
    )
    this.petals.forEach((material) => {
      material.vertexColors = true
    })
    // Translucent edges catch the low sun even on the shaded side of a rose.
    this.gardenPetals = this.petals.map((paint) => {
      const petal = s.mat(paint.clone())
      petal.side = T.DoubleSide
      petal.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
          vec3 sunDir=normalize(mat3(viewMatrix)*vec3(.28,.4,-1.));
          float backlight=pow(max(0.,dot(-normal,sunDir)),1.4);
          outgoingLight+=diffuseColor.rgb*vec3(1.,.59,.27)*(.075+.39*backlight)*vColor.r;
          #include <opaque_fragment>
        `,
        )
      }
      return petal
    })
    this.greens = ['#647759', '#849477', '#455d45', '#a2ab86'].map((color) => s.standard(color, 0.75))
    ;[...this.petals, ...this.greens].forEach((m) => {
      m.side = T.DoubleSide
    })
  }
  flower(b: Builder, p: XYZ, r: number, side = 0) {
    const rnd = this.rand
    b.put(
      this.rose,
      this.petals[Math.floor(rnd() * 5)],
      p,
      [r, r * (0.87 + rnd() * 0.19), r],
      [(rnd() - 0.5) * 0.95, side + (rnd() - 0.5) * 0.9, rnd() * 6.28],
    )
  }
  sprig(b: Builder, base: XYZ, length: number, angle: number, depth: number, eucalyptus = false) {
    const rnd = this.rand,
      [x, y, z] = base,
      dx = Math.sin(angle) * length,
      dy = Math.cos(angle) * length
    const tip: XYZ = [x + dx, y + dy, z + depth]
    b.link(base, tip, 0.0055, this.greens[0])
    const pairs = eucalyptus ? 4 : 5
    for (let j = 0; j < pairs; j++) {
      const t = (j + 0.5) / pairs
      for (const sign of [-1, 1]) {
        const l = length * (0.22 + 0.07 * rnd()) * (1.2 - 0.5 * t)
        b.put(
          this.leaf[eucalyptus ? 1 : 0],
          this.greens[Math.floor(rnd() * 4)],
          [x + dx * t, y + dy * t, z + depth * t],
          [l, l, l],
          [(rnd() - 0.5) * 0.9, (rnd() - 0.5) * 0.7, -angle + sign * (0.55 + rnd() * 0.67)],
        )
      }
    }
  }
  cluster(b: Builder, center: XYZ, r: number, count: number) {
    const rnd = this.rand
    for (let j = 0; j < count; j++) {
      const t = rnd() * Math.PI * 2,
        d = Math.sqrt(rnd()) * r
      const p: XYZ = [
        center[0] + Math.cos(t) * d,
        center[1] + Math.sin(t) * d * 0.8,
        center[2] + (1 - d / r) * r * 0.52 + rnd() * 0.035,
      ]
      this.flower(b, p, r * (0.35 + rnd() * 0.27))
    }
    for (let j = 0; j < count; j++) {
      this.sprig(
        b,
        center,
        r * (1.2 + rnd() * 0.9),
        (j / count) * 6.28 + rnd() * 0.4,
        rnd() * 0.17,
        j % 3 === 0,
      )
    }
    for (let j = 0; j < 2; j++) {
      const t = rnd() * 6.28,
        dx = Math.cos(t) * r * 1.2,
        dy = Math.sin(t) * r * 1.2
      b.link(center, [center[0] + dx, center[1] + dy, center[2] + 0.08], 0.003, this.greens[0])
      for (let k = 0; k < 5; k++) {
        const pepper = 0.01 + rnd() * 0.007
        b.put(
          this.filler,
          this.ivory,
          [
            center[0] + dx + (rnd() - 0.5) * 0.06,
            center[1] + dy + (rnd() - 0.5) * 0.08,
            center[2] + 0.08 + rnd() * 0.04,
          ],
          [pepper, pepper * 0.8, pepper],
        )
      }
    }
  }
  // Build a mound of roses on a half ellipsoid so it has a back and sides
  // as the camera passes. Tilt the outer blooms towards the aisle.
  bed(b: Builder, [x, y, z]: XYZ, r: number, side: number) {
    const random = this.rand
    // An irregular collar of leaves sits low on the turf under the outer blooms.
    const leaves = seeded(Math.round(-z * 360 + side * 57))
    const angle = new T.Euler()
    for (let i = 0; i < 57; i++) {
      const a = i * 2.39996
      const size = r * (0.136 + 0.145 * leaves())
      angle
        .set(Math.PI / 2 - 0.14 - 0.62 * leaves(), a + leaves() - 0.5, (leaves() - 0.5) * 0.53, 'YXZ')
        .reorder('XYZ')
      b.put(
        this.leaf[i % 2],
        this.greens[i % 3],
        [x + Math.sin(a) * r * 0.51, y + 0.005, z + Math.cos(a) * r * 0.388],
        [size * 0.84, size, size],
        [angle.x, angle.y, angle.z],
      )
    }
    for (let j = 0; j < 43; j++) {
      const angle = j * 2.39996
      const rise = (j + 0.5) / 43
      const spread = Math.sqrt(1 - rise * rise) * (0.88 + 0.25 * random())
      const dx = Math.cos(angle) * spread,
        dz = Math.sin(angle) * spread
      const tip: XYZ = [
        x + dx * 0.65 * r,
        y + r * (0.079 + rise * (0.36 + 0.21 * random())),
        z + dz * 0.48 * r,
      ]
      if (j % 2 === 0)
        this.sprig(
          b,
          [x + dx * 0.42 * r, y, z + dz * 0.29 * r],
          r * (0.18 + 0.43 * rise),
          dx * 1.05 + (random() - 0.5) * 0.7,
          dz * 0.2 * r,
          j % 4 === 0,
        )
      b.link([x + dx * 0.35 * r, y, z + dz * 0.22 * r], tip, 0.0048, this.greens[2])
      const size = r * (0.072 + 0.067 * random())
      const normal = new T.Vector3(dx - side * 0.48, rise + 0.23, dz + 0.38).normalize()
      const pitch = -Math.atan2(normal.y, normal.z),
        yaw = Math.asin(normal.x)
      b.put(
        this.rose,
        this.gardenPetals[Math.floor(random() * 5)],
        tip,
        [size, size, size],
        [pitch, yaw, random() * Math.PI],
      )
      if (j % 3 === 0) {
        const spray: XYZ = [x + dx * 0.76 * r, y + r * (0.12 + 0.53 * rise), z + dz * 0.58 * r]
        b.link([x + dx * 0.46 * r, y, z + dz * 0.3 * r], spray, 0.003, this.greens[2])
        for (let k = 0; k < 6; k++) {
          const a = 2.4 * k
          const bud = 0.012 + 0.011 * random()
          b.put(
            this.filler,
            this.ivory,
            [
              spray[0] + 0.043 * Math.sin(a),
              spray[1] + random() * 0.073,
              spray[2] + 0.041 * Math.cos(a),
            ],
            [bud, bud * 0.8, bud],
          )
        }
      }
    }
  }
  // Layer detailed cutout sprays among the solid stems. Each follows its local arch tangent.
  spray(b: Builder, p: XYZ, width: number, height: number, angle: number, tilt: number) {
    b.put(this.s.plane, this.bouquet, p, [width, height, 1], [0, tilt, angle])
  }
  entrance(root: T.Object3D, w: number, h: number) {
    const sways: T.Group[] = []
    for (const side of [-1, 1]) {
      const b = new Builder(this.s, root, [side * (w + 0.38), 0.15, 0.33])
      const rnd = this.rand
      // Two independently dressed garlands meet over the fanlight.
      for (let i = 0; i <= 10; i++) {
        const t = i / 10,
          a = (t * Math.PI) / 2
        const x = side * ((w + 0.38) * Math.cos(a) - (w + 0.38))
        const y = h + 0.08 + 1.02 * Math.sin(a)
        this.cluster(
          b,
          [x, y, 0.03 + Math.sin(i) * 0.05],
          0.17 + 0.1 * Math.pow(Math.sin(i * 0.8 + side), 2),
          3 + Math.round(rnd() * 2),
        )
      }
      for (let j = 0; j < 10; j++) {
        const t = j / 9,
          density = 0.16 + 0.1 * Math.pow(Math.cos(t * 5), 2)
        this.cluster(
          b,
          [side * (0.07 * Math.sin(t * 9)), 0.24 + t * (h - 0.17), 0.02],
          density,
          j % 3 === 0 ? 5 : 3,
        )
      }
      this.cluster(b, [side * 0.2, 0.27, 0.01], 0.35, 11)
      for (let j = 0; j < 4; j++) {
        const x = side * (0.2 + 0.07 * j),
          y = h + 0.12 - j * 0.19
        this.sprig(b, [x, y, 0.08], 0.45 + rnd() * 0.22, side * (2.65 + rnd() * 0.35), 0.08, true)
      }
      for (let j = 0; j < 6; j++) {
        const x = side * 0.106 * Math.sin(j * 2.1 + side * 0.5)
        const width = 0.89 + 0.2 * Math.cos(j * 2.8 + side)
        this.spray(
          b,
          [x, 0.54 + j * 0.62, 0.23 + 0.025 * Math.cos(j)],
          width,
          0.94,
          (j % 2) * Math.PI + side * Math.cos(j) * 0.18,
          side * (j % 2 ? 0.34 : -0.26),
        )
      }
      for (let i = 0; i < 4; i++) {
        const a = ((i + 0.5) * Math.PI) / 8
        const x = side * (w + 0.38) * (Math.cos(a) - 1)
        const y = h + 0.08 + 1.02 * Math.sin(a)
        const angle = side * Math.atan2((w + 0.38) * Math.sin(a), 1.02 * Math.cos(a))
        this.spray(
          b,
          [x, y, 0.22 + 0.014 * i],
          0.91 + (i % 2) * 0.12,
          1.02,
          angle + (i % 2) * Math.PI,
          side * 0.2,
        )
      }
      this.spray(b, [side * 0.23, 0.43, 0.28], 1.01, 0.96, side * 0.91, -side * 0.26)
      sways.push(b.flush())
    }
    return sways
  }
}
