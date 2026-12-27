import * as T from 'three'
import { Studio, canvasMap, seeded } from './studio'
import { entranceConfig as c } from '../../config/entranceConfig'

export function petalGeometry(s: Studio) {
  const shape = new T.Shape()
  shape.moveTo(0, -0.56)
  shape.bezierCurveTo(-0.42, -0.31, -0.71, 0.53, -0.19, 0.53)
  shape.bezierCurveTo(0.04, 0.43, 0.19, 0.61, 0.36, 0.43)
  shape.bezierCurveTo(0.64, 0.1, 0.21, -0.4, 0, -0.56)
  const geo = s.geo(new T.ShapeGeometry(shape, 5)),
    pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) pos.setZ(i, 0.36 * pos.getX(i) ** 2 + 0.19 * pos.getY(i) ** 2)
  geo.computeVertexNormals()
  // A lighter lip and deeper fold help the thin petals read as they tumble.
  const tint = new T.BufferAttribute(new Float32Array(pos.count * 3), 3)
  for (let i = 0; i < pos.count; i++) {
    const lip = T.MathUtils.smoothstep(pos.getY(i), -0.48, 0.39)
    const fold = 0.74 + 0.26 * Math.abs(pos.getX(i) * 1.8)
    tint.setXYZ(i, fold + 0.21 * lip, fold * (0.63 + 0.56 * lip), fold * (0.6 + 0.65 * lip))
  }
  geo.setAttribute('color', tint)
  return geo
}

export function atmosphere(s: Studio, root: T.Group, mobile: boolean) {
  const rnd = seeded(165),
    count = mobile ? c.mobile.petals : c.ambient.petals
  const geo = petalGeometry(s)
  const petalMat = s.standard('#fffafa', 0.83)
  petalMat.side = T.DoubleSide
  petalMat.vertexColors = true
  const petals = new T.InstancedMesh(geo, petalMat, count)
  petals.frustumCulled = false
  petals.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const palette = ['#ffcec0', '#f19995', '#d77980', '#fcb2ac']
  const seeds = Array.from({ length: count }, (_, i) => {
    petals.setColorAt(i, new T.Color(palette[i % palette.length]))
    return {
      x: (i % 2 ? 1 : -1) * (0.15 + rnd() * (mobile ? 1.58 : 3.65)),
      y: (i + rnd()) / count,
      z: 0.25 + rnd() * 1.92,
      phase: rnd() * 6.28,
      speed: 0.035 + rnd() * 0.049,
      flutter: 0.8 + rnd() * 1.23,
      size: 0.032 + rnd() * 0.045,
    }
  })
  if (c.effects.petals) {
    root.add(petals)
  }
  const n = mobile ? c.mobile.dust : c.ambient.dust
  const dots = new Float32Array(n * 3),
    colors = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) {
    dots[i * 3] = (rnd() - 0.5) * (i % 3 === 0 ? 1.9 : 10)
    dots[i * 3 + 1] = -2.45 + rnd() * 5.1
    dots[i * 3 + 2] = rnd() * 2.7
    colors.set([0.65 + 0.35 * rnd(), 0.49 + 0.31 * rnd(), 0.26 + 0.2 * rnd()], i * 3)
  }
  const particles = s.geo(new T.BufferGeometry())
  particles.setAttribute('position', new T.BufferAttribute(dots, 3))
  particles.setAttribute('color', new T.BufferAttribute(colors, 3))
  const halo = s.tex(
    canvasMap(64, (ctx) => {
      const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
      g.addColorStop(0, '#fff')
      g.addColorStop(0.19, '#fff9dfd9')
      g.addColorStop(0.52, '#ffe8b040')
      g.addColorStop(1, '#ffdc9700')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, 64, 64)
    }),
  )
  const points = new T.Points(
    particles,
    s.mat(
      new T.PointsMaterial({
        map: halo,
        vertexColors: true,
        size: 0.035,
        transparent: true,
        opacity: 0.58,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    ),
  )
  if (c.effects.dust) root.add(points)
  const pose = new T.Object3D()
  return (time: number, open: number, quiet: boolean) => {
    const t = quiet ? 0 : time
    const fallScale = 1 - T.MathUtils.smoothstep(open, 0.56, 1)
    petals.visible = fallScale > 0
    if (c.effects.petals && petals.visible)
      seeds.forEach((p, i) => {
        const phase = t * p.flutter + p.phase
        const progress = (p.y + t * p.speed) % 1
        const edge =
          T.MathUtils.smoothstep(progress, 0, 0.05) * (1 - T.MathUtils.smoothstep(progress, 0.95, 1))
        pose.position.set(
          p.x + 0.23 * Math.sin(phase * 0.61) + 0.071 * Math.sin(phase * 1.38),
          -2.24 + 5.12 * (1 - progress) + 0.046 * Math.cos(phase),
          p.z + 0.18 * Math.sin(phase * 0.85),
        )
        pose.rotation.set(
          p.phase + t * 0.69 + 0.56 * Math.cos(phase),
          phase * 0.64,
          p.phase + 0.91 * Math.sin(phase * 0.71),
        )
        pose.scale.setScalar(p.size * edge * fallScale)
        pose.updateMatrix()
        petals.setMatrixAt(i, pose.matrix)
      })
    petals.instanceMatrix.needsUpdate = true
    points.material.opacity = 0.48 * (1 - T.MathUtils.smoothstep(open, 0.35, 0.78))
    points.position.set(0.1 * Math.sin(t * 0.18), 0.1 * Math.sin(t * 0.13), 0.04 * Math.cos(t * 0.17))
  }
}
