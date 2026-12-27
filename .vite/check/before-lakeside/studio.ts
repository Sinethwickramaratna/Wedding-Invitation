import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { entranceConfig as c } from '../../config/entranceConfig'

export type XYZ = [number, number, number]
export const v = (p: XYZ) => new T.Vector3(...p)
export function seeded(seed: number) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
}
export function canvasMap(size: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  draw(canvas.getContext('2d')!)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  return map
}
export class Studio {
  readonly geometries = new Set<T.BufferGeometry>()
  readonly materials = new Set<T.Material>()
  readonly textures = new Set<T.Texture>()
  geo<G extends T.BufferGeometry>(g: G) {
    this.geometries.add(g)
    return g
  }
  mat<M extends T.Material>(m: M) {
    this.materials.add(m)
    return m
  }
  tex<M extends T.Texture>(m: M) {
    this.textures.add(m)
    return m
  }
  standard(color: string, roughness = 0.65, metalness = 0) {
    return this.mat(new T.MeshStandardMaterial({ color, roughness, metalness }))
  }
  readonly cube = this.geo(new T.BoxGeometry(1, 1, 1))
  readonly sphere = this.geo(new T.SphereGeometry(1, 8, 5))
  readonly stem = this.geo(new T.CylinderGeometry(1, 1, 1, 5, 1, true))
  readonly rod = this.geo(new T.CylinderGeometry(1, 1, 1, 10))
  readonly plane = this.geo(new T.PlaneGeometry(1, 1))
  readonly ring = this.geo(new T.TorusGeometry(1, 0.085, 7, 40))
  readonly wood = this.standard(c.materials.ivory, 0.47)
  readonly panel = this.standard(c.materials.panel, 0.49)
  readonly stone = this.standard('#fff8f0', 0.56)
  readonly bevel = this.standard('#f5e9d1', 0.58)
  readonly shade = this.standard('#aa9476', 0.7)
  readonly gold = this.standard(c.materials.gold, c.materials.goldRoughness, c.materials.goldMetalness)
  readonly brass = this.standard(c.materials.antique, 0.38, 0.76)
  readonly copper = this.standard('#61533c', 0.38, 0.73)
  readonly glass = this.mat(
    new T.MeshPhysicalMaterial({
      color: '#ffebc9',
      transparent: true,
      opacity: 0.12,
      roughness: 0.12,
      metalness: 0.15,
      depthWrite: false,
    }),
  )
  readonly wax = this.standard('#fff1d7', 0.72)
  readonly marble = this.standard('#fff8ee', 0.32, 0.11)
  readonly glow = this.mat(new T.MeshBasicMaterial({ color: '#fff0bd', toneMapped: false }))
  // Warm, feathered light pools for the lanterns and garden lights.
  readonly radiance = this.mat(
    new T.MeshBasicMaterial({
      map: this.tex(
        canvasMap(128, (ctx) => {
          const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
          grad.addColorStop(0, '#fff6d78f')
          grad.addColorStop(0.22, '#ffd07c50')
          grad.addColorStop(0.55, '#f0b87020')
          grad.addColorStop(1, '#e4996700')
          ctx.fillStyle = grad
          ctx.fillRect(0, 0, 128, 128)
        }),
      ),
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  )
  readonly contact = this.mat(
    new T.MeshBasicMaterial({
      map: this.tex(
        canvasMap(64, (ctx) => {
          const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
          g.addColorStop(0, 'rgba(54,37,21,.52)')
          g.addColorStop(0.5, 'rgba(66,49,28,.26)')
          g.addColorStop(1, 'rgba(75,59,39,0)')
          ctx.fillStyle = g
          ctx.fillRect(0, 0, 64, 64)
        }),
      ),
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
  )
  constructor(oak: HTMLImageElement, marble: HTMLImageElement) {
    const texture = (image: HTMLImageElement, x = 1, y = 1) => {
      const map = this.tex(new T.Texture(image))
      map.colorSpace = T.SRGBColorSpace
      map.wrapS = map.wrapT = T.MirroredRepeatWrapping
      map.repeat.set(x, y)
      map.anisotropy = 4
      map.needsUpdate = true
      return map
    }
    const grain = texture(oak, 1, 2)
    this.wood.map = grain
    this.wood.bumpMap = grain
    this.wood.bumpScale = 0.013
    this.wood.roughnessMap = grain
    this.panel.map = grain
    this.panel.bumpMap = grain
    this.panel.bumpScale = 0.012
    this.marble.map = texture(marble)
    this.marble.roughnessMap = this.marble.map
    this.marble.bumpMap = this.marble.map
    this.marble.bumpScale = 0.002
    this.stone.map = texture(marble, 2, 1)
    this.stone.bumpMap = this.stone.map
    this.stone.bumpScale = 0.008
    this.bevel.map = texture(oak)
    this.bevel.bumpMap = this.bevel.map
    this.bevel.bumpScale = 0.005
    this.gold.roughnessMap = grain
    this.brass.roughnessMap = grain
    this.wax.emissive.set('#ffae53')
    this.wax.emissiveIntensity = 0.11
  }
  release() {
    this.geometries.forEach((g) => g.dispose())
    this.materials.forEach((m) => m.dispose())
    this.textures.forEach((t) => t.dispose())
  }
}

// Batch within each independently moving part, keeping the pivots intact.
export class Builder {
  readonly group = new T.Group()
  private entries = new Map<T.Material, Map<T.BufferGeometry, T.Matrix4[]>>()
  private transform = new T.Object3D()
  constructor(
    readonly s: Studio,
    parent: T.Object3D,
    position: XYZ = [0, 0, 0],
  ) {
    this.group.position.set(...position)
    parent.add(this.group)
  }
  put(g: T.BufferGeometry, m: T.Material, p: XYZ, scale: XYZ = [1, 1, 1], rot: XYZ = [0, 0, 0]) {
    this.transform.position.set(...p)
    this.transform.scale.set(...scale)
    this.transform.rotation.set(...rot)
    this.transform.updateMatrix()
    this.add(g, m, this.transform.matrix)
  }
  private add(g: T.BufferGeometry, m: T.Material, matrix: T.Matrix4) {
    if (!this.entries.has(m)) this.entries.set(m, new Map())
    const geos = this.entries.get(m)!
    if (!geos.has(g)) geos.set(g, [])
    geos.get(g)!.push(matrix.clone())
  }
  box(m: T.Material, p: XYZ, scale: XYZ, rot?: XYZ) {
    this.put(this.s.cube, m, p, scale, rot)
  }
  ball(m: T.Material, p: XYZ, scale: XYZ, rot?: XYZ) {
    this.put(this.s.sphere, m, p, scale, rot)
  }
  link(a: XYZ, b: XYZ, r: number, m: T.Material) {
    const diff = v(b).sub(v(a))
    this.transform.position.copy(v(a).lerp(v(b), 0.5))
    this.transform.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), diff.clone().normalize())
    this.transform.scale.set(r, diff.length(), r)
    this.transform.updateMatrix()
    this.add(this.s.stem, m, this.transform.matrix)
  }
  tube(points: XYZ[], r: number, m: T.Material, segments = 20) {
    const curve = new T.CatmullRomCurve3(points.map(v))
    this.put(this.s.geo(new T.TubeGeometry(curve, segments, r, 5, false)), m, [0, 0, 0])
  }
  lathe(profile: number[][], m: T.Material, p: XYZ, segments = 36) {
    this.put(
      this.s.geo(
        new T.LatheGeometry(
          profile.map(([r, h]) => new T.Vector2(r, h)),
          segments,
        ),
      ),
      m,
      p,
    )
  }
  pool(x: number, y: number, z: number, w: number, d: number) {
    this.put(this.s.plane, this.s.radiance, [x, y + 0.005, z], [w, d, 1], [-Math.PI / 2, 0, 0])
  }
  shadow(x: number, y: number, z: number, w: number, d: number) {
    this.put(this.s.plane, this.s.contact, [x, y + 0.003, z], [w, d, 1], [-Math.PI / 2, 0, 0])
  }
  flush() {
    for (const [mat, geos] of this.entries) {
      const merged: T.BufferGeometry[] = []
      for (const [geo, matrices] of geos) {
        if (matrices.length >= 5) {
          const mesh = new T.InstancedMesh(geo, mat, matrices.length)
          matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix))
          this.finish(mesh, mat)
        } else
          for (const matrix of matrices) {
            const clone = geo.index ? geo.toNonIndexed() : geo.clone()
            if (!clone.attributes.uv)
              clone.setAttribute(
                'uv',
                new T.Float32BufferAttribute(new Float32Array(clone.attributes.position.count * 2), 2),
              )
            clone.applyMatrix4(matrix)
            merged.push(clone)
          }
      }
      if (merged.length) {
        const g = this.s.geo(mergeGeometries(merged)!)
        this.finish(new T.Mesh(g, mat), mat)
        merged.forEach((part) => part.dispose())
      }
    }
    this.entries.clear()
    return this.group
  }
  private finish(mesh: T.Mesh, mat: T.Material) {
    mesh.castShadow = !mat.transparent && mat !== this.s.glow
    mesh.receiveShadow = !mat.transparent
    this.group.add(mesh)
  }
}
