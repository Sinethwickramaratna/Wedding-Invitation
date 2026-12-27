import * as T from 'three'
import { Studio } from './studio'
import { finish } from './sunlight'
import { terrace } from './Terrace'
import { entranceConfig as c } from '../../config/entranceConfig'

// Measured edges of the opening and the brass pulls in each source texture.
// All coordinates here are in image pixels, from the top left.
const wide = { left: 717, seam: 935, right: 1145, top: 183, bottom: 718, handles: [915, 956], pull: 472 }
const tall = { left: 277, seam: 472, right: 663, top: 639, bottom: 1185, handles: [453, 490], pull: 935 }

export function entrance(s: Studio, image: HTMLImageElement, portrait: boolean, stone: T.Texture) {
  const { left, seam, right, top, bottom, handles, pull } = portrait ? tall : wide
  const { naturalWidth: w, naturalHeight: h } = image
  const unit = c.door.height / (bottom - top)
  const x = (u: number) => (u - seam) * unit
  const y = (v: number) => (h * 0.5 - v) * unit
  const map = s.photo(image)
  const root = new T.Group()
  const jamb = finish(s, map, 0, new T.Vector2(-1, -1))
  const wood = s.standard('#b58a52', 0.62)
  const edge = s.standard('#e8cf99', 0.48)
  const latch = s.standard('#ce9944', 0.26, 0.57)
  const box = s.geo(new T.BoxGeometry())
  function block(
    parent: T.Group,
    mat: T.Material,
    x: number,
    y: number,
    z: number,
    width: number,
    height: number,
    depth: number,
  ) {
    const m = new T.Mesh(box, mat)
    m.position.set(x, y, z)
    m.scale.set(width, height, depth)
    parent.add(m)
  }

  // A continuous four-sided surround leaves the passage physically open.
  function surface(
    parent: T.Group,
    mat: T.Material,
    u0: number,
    v0: number,
    u1: number,
    v1: number,
    hinge = 0,
    handle = 0,
  ) {
    const panel = hinge !== 0
    const geo = s.geo(new T.PlaneGeometry(1, 1, panel ? 104 : 1, panel ? 176 : 1))
    const { position, uv } = geo.attributes
    const px = u1 - u0,
      py = v1 - v0
    const ridge = (d: number) => Math.max(0, 1 - Math.abs(d) / 0.014)
    for (let i = 0; i < position.count; i++) {
      const a = uv.getX(i),
        b = 1 - uv.getY(i)
      const u = u0 + a * px,
        v = v0 + b * py
      let depth = 0
      if (panel) {
        const radial = Math.min(a, 1 - a)
        const lip = Math.min(radial, (b * py) / px, ((1 - b) * py) / px)
        // Twin inset panels, raised gilt beading and a rounded drop handle.
        const gap = (Math.abs(b - 0.67) * py) / px
        const inset = Math.min(lip, gap)
        depth = 0.012 * ridge(lip - 0.067) + 0.026 * ridge(inset - 0.151) + 0.018 * ridge(inset - 0.228)
        const offset = (u - handle) / (0.035 * px)
        const vertical = (v - pull) / (0.048 * py)
        const radius = 1 - offset * offset - vertical * vertical
        if (radius > 0) depth += Math.sqrt(radius) * 0.093
      }
      position.setXYZ(i, x(u) - hinge, y(v), depth)
      uv.setXY(i, u / w, 1 - v / h)
    }
    parent.add(new T.Mesh(geo, mat))
  }
  surface(root, jamb, -w, 0, left, bottom)
  surface(root, jamb, right, 0, 2 * w, bottom)
  surface(root, jamb, left, 0, right, top)
  const floorY = y(bottom)
  const paving = terrace(s, map, stone, floorY, seam, unit, x(left), x(right))
  root.add(paving.mesh)

  const parts = handles.map((handle, i) => {
    const sign = i === 0 ? 1 : -1
    const u = i === 0 ? left : right
    const hinge = x(u)
    const pivot = new T.Group()
    pivot.position.x = hinge
    root.add(pivot)
    const material = finish(s, map, hinge, new T.Vector2(handle / w, 1 - pull / h))
    surface(pivot, material, Math.min(u, seam), top, Math.max(u, seam), bottom, hinge, handle)
    const width = Math.abs(x(seam) - hinge)
    const half = sign * width * 0.5
    const mid = y((top + bottom) * 0.5)
    const depth = c.door.thickness
    block(pivot, wood, half, mid, -depth / 2 - 0.001, width - 0.002, c.door.height, depth)
    for (const z of [-0.008, -depth + 0.008])
      block(pivot, edge, sign * (width - 0.002), mid, z, 0.004, c.door.height, 0.009)
    block(pivot, latch, sign * width, y(pull), -depth * 0.5, 0.004, 0.195, 0.047)
    const anchor = new T.Object3D()
    anchor.position.set(x(handle) - hinge, y(pull), 0)
    pivot.add(anchor)
    return { pivot, material, anchor, sign }
  })
  const point = new T.Vector3()
  let hover = 0
  return {
    root,
    floorY,
    distance(aspect: number, fov: number) {
      // Allow a little extra wall at the edges on wide monitors so both the
      // top carving and the threshold are visible.
      const span = portrait
        ? Math.min(h * 0.89, Math.max(h * 0.66, (2 * (w - seam)) / aspect))
        : Math.min(h, Math.max(h * 0.91, (2 * seam) / aspect))
      return (span * unit) / (2 * Math.tan(T.MathUtils.degToRad(fov * 0.5)))
    },
    update(
      camera: T.PerspectiveCamera,
      start: number,
      width: number,
      height: number,
      time: number,
      opening: number,
      unlock: number,
      highlight: boolean,
      buttons: (HTMLButtonElement | null)[],
    ) {
      jamb.uniforms.time.value = time
      const angle = opening * T.MathUtils.degToRad(c.door.angle)
      paving.update(start, angle)
      hover = T.MathUtils.lerp(hover, highlight ? 1 : 0, 0.14)
      parts.forEach(({ pivot, anchor, material, sign }, i) => {
        pivot.rotation.y = sign * angle
        const uniforms = material.uniforms
        uniforms.distanceAtRest.value = start
        uniforms.time.value = time
        uniforms.opening.value = opening
        uniforms.glint.value =
          (0.28 * hover + 0.45 * unlock + 0.09 * Math.pow(Math.max(0, Math.cos(time * 1.1)), 12)) *
          (1 - opening)
        const button = buttons[i]
        if (!button || opening > 0) return
        anchor.getWorldPosition(point).project(camera)
        button.style.left = (1 + point.x) * 50 + '%'
        button.style.top = (1 - point.y) * 50 + '%'
        button.style.width = Math.max(44, height * 0.041) + 'px'
        button.style.height = Math.max(52, height * (portrait ? 0.062 : 0.092)) + 'px'
      })
    },
  }
}
