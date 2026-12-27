import * as T from 'three'
import { Builder, Studio, canvasMap, seeded, type XYZ } from './studio'
import { entranceConfig as c } from '../../config/entranceConfig'

export function frame(
  b: Builder,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  rail: number,
  depth: number,
  mat: T.Material,
) {
  for (const k of [-1, 1]) {
    b.box(mat, [x + (k * (w - rail)) / 2, y, z], [rail, h, depth])
    b.box(mat, [x, y + (k * (h - rail)) / 2, z], [w - rail * 2, rail, depth])
  }
}
export function column(b: Builder, x: number, z: number, height: number, r: number, base = 0) {
  const s = b.s
  b.box(s.shade, [x, base + 0.06, z], [r * 3.08, 0.12, r * 3.08])
  b.box(s.bevel, [x, base + 0.17, z], [r * 2.92, 0.15, r * 2.92])
  b.lathe(
    [
      [r * 1.5, 0.23],
      [r * 1.5, 0.27],
      [r * 1.3, 0.29],
      [r * 1.42, 0.32],
      [r * 1.42, 0.36],
      [r * 1.2, 0.4],
      [r * 1.18, 0.45],
      [r, 0.5],
    ],
    s.bevel,
    [x, base, z],
  )
  const flutes = 18,
    seg = flutes * 5,
    positions: number[] = [],
    uv: number[] = [],
    indices: number[] = []
  for (let j = 0; j <= 3; j++)
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI * 2,
        taper = 1 - (0.14 * j) / 3
      const radius = r * taper * (1 - 0.074 * Math.max(0, Math.cos(a * flutes)))
      positions.push(Math.cos(a) * radius, 0.45 + ((height - 0.91) * j) / 3, Math.sin(a) * radius)
      uv.push(i / seg, j / 3)
      if (i < seg && j < 3) {
        const n = j * (seg + 1) + i
        indices.push(n, n + seg + 1, n + 1, n + 1, n + seg + 1, n + seg + 2)
      }
    }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(indices)
  g.computeVertexNormals()
  b.put(s.geo(g), s.stone, [x, base, z])
  b.lathe(
    [
      [r * 0.9, 0],
      [r * 1.04, 0.035],
      [r * 1.07, 0.07],
      [r * 0.95, 0.09],
      [r * 1.16, 0.16],
      [r * 1.3, 0.2],
      [r * 1.32, 0.25],
      [r * 1.49, 0.3],
      [r * 1.5, 0.34],
    ],
    s.bevel,
    [x, base + height - 0.47, z],
  )
  b.box(s.stone, [x, base + height - 0.07, z], [r * 3.12, 0.14, r * 3.12])
  for (const sign of [-1, 1]) {
    b.put(
      s.ring,
      s.shade,
      [x + sign * r * 0.91, base + height - 0.23, z + r * 0.96],
      [r * 0.38, r * 0.38, r * 0.65],
    )
    b.ball(
      s.bevel,
      [x + sign * r * 0.91, base + height - 0.23, z + r * 0.94],
      [r * 0.27, r * 0.27, r * 0.15],
    )
  }
}
function archLine(
  b: Builder,
  x: number,
  y: number,
  z: number,
  rx: number,
  ry: number,
  r: number,
  m: T.Material,
) {
  const points: XYZ[] = Array.from({ length: 25 }, (_, i) => {
    const a = (i * Math.PI) / 24
    return [x + Math.cos(a) * rx, y + Math.sin(a) * ry, z]
  })
  b.tube(points, r, m, 48)
}
// A shallow coffer has an inset plaster face, stepped rim and a gilded boss.
// Keep the roof out of the shadow map so the opening still receives sunlight.
function ceiling(s: Studio, root: T.Group) {
  const b = new Builder(s, root)
  const plaster = s.standard('#fff0d7', 0.83)
  const rim = s.standard('#e4cfad', 0.63)
  const recess = s.standard('#fff6e2', 0.86)
  recess.map = s.tex(
    canvasMap(256, (ctx) => {
      ctx.fillStyle = '#fff7e7'
      ctx.fillRect(0, 0, 256, 256)
      for (let i = 0; i < 4; i++) {
        const shade = ctx.createLinearGradient(0, 0, 0, 56)
        shade.addColorStop(0, '#633718cc')
        shade.addColorStop(0.17, '#865b3744')
        shade.addColorStop(1, '#d7975600')
        ctx.fillStyle = shade
        ctx.fillRect(0, 0, 256, 56)
        ctx.translate(256, 0)
        ctx.rotate(Math.PI / 2)
      }
    }),
  )
  const size = 2.14
  b.box(plaster, [0, 5.57, 4], [24, 0.52, 12])
  for (let i = -2; i <= 2; i++) {
    for (let j = 0; j < 3; j++) {
      const x = i * size,
        z = 0.32 + (j + 0.5) * size
      b.box(recess, [x, 5.3, z], [size, 0.03, size])
      for (const [inset, rail, drop, material] of [
        [0.015, 0.092, 0.125, plaster],
        [0.108, 0.037, 0.098, rim],
        [0.147, 0.014, 0.078, s.gold],
        [0.163, 0.05, 0.055, plaster],
      ] as const) {
        const w = size - inset * 2,
          off = (w - rail) * 0.5
        for (const sign of [-1, 1]) {
          b.box(material, [x + off * sign, 5.29 - drop / 2, z], [rail, drop, w])
          b.box(material, [x, 5.29 - drop / 2, z + off * sign], [w - 2 * rail, drop, rail])
        }
      }
      b.put(s.ring, rim, [x, 5.274, z], [0.315, 0.315, 0.21], [Math.PI / 2, 0, 0])
      for (let k = 0; k < 12; k++) {
        const a = (k * Math.PI) / 6
        b.ball(
          plaster,
          [x + 0.15 * Math.cos(a), 5.275, z + 0.15 * Math.sin(a)],
          [0.119, 0.045, 0.032],
          [0, -a, 0],
        )
      }
      b.ball(s.brass, [x, 5.25, z], [0.069, 0.041, 0.069])
    }
  }
  b.flush().children.forEach((mesh) => {
    mesh.castShadow = false
  })
}

export function facade(s: Studio, root: T.Group, mural: T.Texture, view: HTMLImageElement) {
  const b = new Builder(s, root)
  const { width: w, height: h } = c.door,
    sill = 0.18
  for (const side of [-1, 1]) {
    b.box(s.stone, [side * (w + 5), 3.1, -0.28], [10, 6.2, 0.42])
    for (const [offset, rail, depth] of [
      [0.05, 0.1, 0.4],
      [0.14, 0.08, 0.34],
      [0.2, 0.065, 0.29],
    ]) {
      b.box(s.bevel, [side * (w + offset), h / 2 + sill, -0.05], [rail, h, depth])
    }
    for (let j = 0; j < 3; j++) {
      const x = side * (3.4 + j * 2.63),
        mw = 2.18
      b.box(s.panel, [x, 2.86, -0.035], [mw + 0.14, 3.48, 0.12])
      const texture = s.tex(mural.clone())
      texture.repeat.set(0.31, 1)
      texture.offset.set(side === 1 ? 0.66 - j * 0.12 : 0.03 + j * 0.13, 0)
      const art = s.standard('#f5ead6', 0.9)
      art.map = texture
      b.put(s.plane, art, [x, 2.86, 0.034], [mw, 3.33, 1])
      frame(b, x, 2.86, 0.048, mw + 0.1, 3.44, 0.045, 0.07, s.bevel)
      frame(b, x, 2.86, 0.085, mw + 0.018, 3.356, 0.014, 0.015, s.brass)
      frame(b, x, 0.62, 0.025, mw, 0.72, 0.052, 0.075, s.bevel)
      frame(b, x, 0.62, 0.041, mw - 0.13, 0.57, 0.016, 0.03, s.shade)
    }
    for (const [y, hh, depth] of [
      [0.1, 0.2, 0.23],
      [0.97, 0.085, 0.21],
      [1.065, 0.035, 0.25],
      [4.77, 0.11, 0.22],
      [4.9, 0.1, 0.32],
      [5.05, 0.2, 0.48],
      [5.2, 0.07, 0.55],
    ]) {
      b.box(s.bevel, [side * (w + 4.9), y, -0.05], [9.8, hh, depth])
    }
    column(b, side * (w + 0.73), 0.12, 4.85, 0.225, sill)
    column(b, side * 4.82, 0.08, 4.85, 0.23, sill)
  }
  b.box(s.stone, [0, h + sill + 1.25, -0.26], [w * 2, 2.5, 0.42])
  for (const [y, hh, depth] of [
    [h + 0.17, 0.12, 0.41],
    [h + 0.26, 0.055, 0.48],
    [5.08, 0.19, 0.45],
    [5.23, 0.08, 0.57],
  ]) {
    b.box(s.bevel, [0, y, -0.04], [w * 2 + 0.46, hh, depth])
  }
  const fanY = h + 0.26,
    rx = w + 0.04,
    ry = 0.78
  const fan = new T.Shape()
  fan.moveTo(-rx, 0)
  fan.absellipse(0, 0, rx, ry, Math.PI, 0, true, 0)
  fan.closePath()
  // Diffuse evening light through the fanlight's fine ribbed glass.
  const enamel = s.standard('#67422c', 0.19, 0.37)
  enamel.emissive.set('#ffdfac')
  enamel.emissiveIntensity = 1.25
  enamel.emissiveMap = s.tex(
    canvasMap(512, (ctx) => {
      ctx.filter = 'blur(7px)'
      ctx.drawImage(view, 0, 0, view.naturalWidth, view.naturalHeight * 0.49, -30, -30, 572, 572)
      ctx.filter = 'none'
      for (let i = 0; i < 512; i += 6) {
        ctx.fillStyle = 'rgba(255,246,218,.23)'
        ctx.fillRect(i, 0, 2, 512)
        ctx.fillStyle = 'rgba(80,44,12,.18)'
        ctx.fillRect(i + 3, 0, 1.5, 512)
      }
      const g = ctx.createRadialGradient(256, 505, 8, 256, 505, 390)
      g.addColorStop(0, '#fff6de')
      g.addColorStop(0.48, '#ffe3b42f')
      g.addColorStop(1, '#45290c66')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, 512, 512)
    }),
  )
  enamel.emissiveMap.repeat.set(1 / (2 * rx), 1 / ry)
  enamel.emissiveMap.offset.x = 0.5
  b.put(s.geo(new T.ShapeGeometry(fan)), enamel, [0, fanY, 0.007])
  for (const [extra, radius, m] of [
    [0.1, 0.075, s.bevel],
    [0.035, 0.029, s.shade],
    [0, 0.022, s.gold],
  ] as const)
    archLine(b, 0, fanY, 0.093, rx + extra, ry + extra, radius, m)
  for (let k = 1; k < 10; k++) {
    const a = (k * Math.PI) / 10
    b.link(
      [Math.cos(a) * 0.23, fanY + Math.sin(a) * 0.15, 0.088],
      [Math.cos(a) * rx, fanY + Math.sin(a) * ry, 0.088],
      0.012,
      s.gold,
    )
  }
  archLine(b, 0, fanY, 0.09, 0.24, 0.15, 0.018, s.gold)
  archLine(b, 0, fanY, 0.09, 0.89, 0.51, 0.012, s.gold)
  ceiling(s, root)
  // Cornice shadow line and dentils behind the arch.
  b.box(s.brass, [0, 5.134, 0.24], [21, 0.025, 0.021])
  for (let i = -43; i <= 43; i++) b.box(s.bevel, [i * 0.234, 5.025, 0.222], [0.118, 0.14, 0.115])
  // Match the scale of the marble veining on the shallow treads to the paving.
  const tread = s.mat(s.marble.clone())
  const vein = s.tex(s.marble.map!.clone())
  vein.repeat.set(1.6, 0.25)
  tread.map = tread.bumpMap = tread.roughnessMap = vein
  // Separate cuts of stone with fine recessed joints. Bake UV offsets into
  // a single surface so the slabs share a material and a draw call.
  const random = seeded(813)
  const positions: number[] = [],
    uvs: number[] = [],
    indices: number[] = []
  for (let i = -10; i <= 10; i++) {
    for (let j = 0; j < 14; j++) {
      const first = positions.length / 3
      const u = random() * 0.53,
        v = random() * 0.66
      const reverse = random() > 0.5
      for (const [dx, dz] of [
        [0, 0],
        [0, 1],
        [1, 1],
        [1, 0],
      ]) {
        positions.push(i * 1.45 + (dx - 0.5) * 1.446, 0, 0.31 + j * 1.04 + (dz - 0.5) * 1.036)
        uvs.push(u + 0.47 * (reverse ? 1 - dx : dx), v + 0.34 * (reverse ? dz : 1 - dz))
      }
      indices.push(first, first + 1, first + 2, first, first + 2, first + 3)
    }
  }
  const paving = s.geo(new T.BufferGeometry())
  paving.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  paving.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2))
  paving.setIndex(indices)
  paving.computeVertexNormals()
  b.put(paving, s.marble, [0, 0, 0])
  b.box(s.shade, [0, -0.106, 6.25], [31, 0.2, 13])
  for (const [height, zfront, width] of [
    [0.06, 1.35, 6.5],
    [0.12, 0.98, 6.22],
    [0.18, 0.61, 5.94],
  ]) {
    b.box(tread, [0, height / 2, (zfront - 0.1) / 2], [width, height, zfront + 0.1])
    b.box(s.shade, [0, height - 0.022, zfront + 0.001], [width - 0.02, 0.012, 0.006])
  }
  for (const side of [-1, 1]) b.shadow(side * 1.96, 0.18, 0.18, 1.05, 1.12)
  b.flush()
}
function panelPath(w: number, h: number, corner: number) {
  const path = new T.Shape(),
    x = w / 2,
    y = h / 2,
    r = Math.min(corner, w * 0.22, h * 0.22)
  path.moveTo(-x + r, -y)
  path.lineTo(x - r, -y)
  path.quadraticCurveTo(x - r, -y + r, x, -y + r)
  path.lineTo(x, y - r)
  path.quadraticCurveTo(x - r, y - r, x - r, y)
  path.lineTo(-x + r, y)
  path.quadraticCurveTo(-x + r, y - r, -x, y - r)
  path.lineTo(-x, -y + r)
  path.quadraticCurveTo(-x + r, -y + r, -x + r, -y)
  path.closePath()
  return path
}
function raisedPanel(b: Builder, x: number, y: number, z: number, w: number, h: number) {
  const s = b.s
  for (const [inset, height, mat] of [
    [0, 0.012, s.shade],
    [0.018, 0.027, s.bevel],
    [0.042, 0.036, s.gold],
    [0.054, 0.039, s.bevel],
    [0.087, 0.014, s.panel],
  ] as const) {
    const sh = panelPath(w - inset * 2, h - inset * 2, 0.11 - inset * 0.5)
    if (mat !== s.panel) {
      const inner = panelPath(w - inset * 2 - 0.066, h - inset * 2 - 0.066, 0.085 - inset * 0.4)
      sh.holes.push(new T.Path(inner.getPoints(8).reverse()))
    }
    const g = s.geo(
      new T.ExtrudeGeometry(sh, {
        depth: 0.009,
        bevelEnabled: true,
        bevelSegments: 1,
        steps: 1,
        bevelSize: 0.007,
        bevelThickness: 0.004,
        curveSegments: 5,
      }),
    )
    if (mat === s.panel) {
      const uv = g.attributes.uv
      const pos = g.attributes.position
      for (let i = 0; i < uv.count; i++)
        uv.setXY(i, pos.getX(i) / (w - 2 * inset) + 0.5, pos.getY(i) / (h - 2 * inset) + 0.5)
    }
    b.put(g, mat, [x, y, z + height])
  }
}
export function doors(s: Studio, root: T.Group) {
  const { width: w, height: h, thickness: d, handleHeight } = c.door
  const pivots: T.Group[] = [],
    handles: T.Group[] = [],
    anchors: T.Object3D[] = []
  const handleGold = s.standard('#eabb65', 0.18, 0.87)
  // Bake the occlusion of the panel lips into the satin paint.
  s.panel.map = s.tex(
    canvasMap(512, (ctx) => {
      ctx.drawImage(s.wood.map!.image as HTMLImageElement, 0, 0, 512, 512)
      for (const [x, y, dx, dy] of [
        [0, 0, 0, 46],
        [0, 0, 49, 0],
        [512, 0, 486, 0],
        [0, 512, 0, 492],
      ]) {
        const g = ctx.createLinearGradient(x, y, dx, dy)
        g.addColorStop(0, '#42260be0')
        g.addColorStop(0.3, '#65381562')
        g.addColorStop(1, '#54381900')
        ctx.fillStyle = g
        ctx.fillRect(0, 0, 512, 512)
      }
    }),
  )
  const casting = s.geo(new T.TorusGeometry(0.098, 0.016, 10, 48))
  for (const side of [-1, 1]) {
    const b = new Builder(s, root, [side * w, 0.18, 0])
    const x = (-side * w) / 2
    b.box(s.wood, [x, h / 2, 0], [w - 0.014, h, d])
    frame(b, x, h / 2, d / 2 + 0.005, w - 0.091, h - 0.087, 0.018, 0.021, s.bevel)
    raisedPanel(b, x, h * 0.688, d / 2, w - 0.25, h * 0.525)
    raisedPanel(b, x, h * 0.194, d / 2, w - 0.25, h * 0.292)
    // Cast botanical relief at the ends of each upper panel.
    for (const sign of [-1, 1]) {
      const y = h * 0.688 + sign * h * 0.188,
        front = d / 2 + 0.069
      for (const lr of [-1, 1]) {
        b.tube(
          [
            [x, y + sign * 0.085, front],
            [x + lr * 0.082, y + sign * 0.029, front],
            [x + lr * 0.17, y + sign * 0.042, front],
            [x + lr * 0.23, y + sign * 0.089, front],
          ],
          0.007,
          s.brass,
          13,
        )
        for (let i = 0; i < 4; i++)
          b.ball(
            s.gold,
            [x + lr * (0.052 + 0.042 * i), y + sign * (0.051 + 0.006 * i), front],
            [0.014, 0.037, 0.008],
            [0, 0, lr * sign * (0.58 + i * 0.16)],
          )
      }
      b.ball(s.gold, [x, y + sign * 0.095, front], [0.025, 0.05, 0.011])
    }
    const hx = -side * (w - 0.162)
    for (const [py, height] of [
      [h * 0.688, h * 0.525],
      [h * 0.194, h * 0.292],
    ]) {
      frame(b, x, py, -d / 2 - 0.012, w - 0.21, height, 0.032, 0.035, s.bevel)
      frame(b, x, py, -d / 2 - 0.018, w - 0.31, height - 0.1, 0.013, 0.024, s.gold)
    }
    for (const py of [0.36, h * 0.5, h - 0.36]) {
      b.box(s.brass, [-side * (w - 0.015), py, 0], [0.02, 0.117, 0.042])
    }
    b.put(s.plane, s.contact, [hx + 0.054, handleHeight - 0.078, d / 2 + 0.016], [0.34, 0.48, 1])
    b.put(s.plane, s.contact, [hx + 0.023, handleHeight - 0.018, d / 2 + 0.015], [0.35, 0.52, 1])
    b.ball(s.brass, [hx, handleHeight - 0.099, 0.089], [0.044, 0.044, 0.048])
    b.ball(s.brass, [hx, handleHeight + 0.047, d / 2 + 0.032], [0.077, 0.206, 0.035])
    b.ball(s.gold, [hx, handleHeight + 0.047, d / 2 + 0.047], [0.056, 0.182, 0.03])
    for (const off of [-0.11, 0.11])
      b.ball(s.copper, [hx, handleHeight + 0.047 + off, d / 2 + 0.068], [0.008, 0.008, 0.005])
    b.ball(handleGold, [hx, handleHeight + 0.096, 0.133], [0.045, 0.046, 0.062])
    for (const yy of [0.39, 1.8, 3.19])
      b.put(s.rod, s.brass, [-side * 0.018, yy, 0.015], [0.024, 0.15, 0.024])
    const handle = new Builder(s, b.group, [hx, handleHeight + 0.09, 0.173])
    handle.put(casting, handleGold, [0, -0.079, 0], [1, 1.11, 1])
    handle.ball(handleGold, [0, -0.184, 0.001], [0.04, 0.029, 0.028])
    handles.push(handle.flush())
    const anchor = new T.Object3D()
    anchor.position.set(hx, handleHeight + 0.006, 0.18)
    b.group.add(anchor)
    anchors.push(anchor)
    pivots.push(b.flush())
  }
  const ornament = new Builder(s, root, [0, 0.18 + h * 0.615, 0.126])
  let ink: T.MeshStandardMaterial | undefined
  if (c.wedding.groomInitial.trim() || c.wedding.brideInitial.trim()) {
    const map = s.tex(
      canvasMap(256, (ctx) => {
        ctx.fillStyle = '#f7e4af'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.font = 'italic 108px Georgia,serif'
        ctx.fillText(
          [c.wedding.groomInitial, c.wedding.brideInitial].filter(Boolean).join(' & '),
          128,
          135,
          240,
        )
      }),
    )
    ink = s.mat(
      new T.MeshStandardMaterial({
        map,
        transparent: true,
        metalness: 0.64,
        roughness: 0.28,
        depthWrite: false,
        alphaTest: 0.1,
      }),
    )
    ornament.put(s.plane, ink, [0, 0, 0.015], [0.7, 0.7, 1])
  }
  return { pivots, handles, anchors, monogram: ornament.flush(), ink, handleGold }
}
