import * as T from 'three'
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
  readonly plane = this.geo(new T.PlaneGeometry(1, 1))
  photo(image: HTMLImageElement) {
    const map = this.tex(new T.Texture(image))
    map.colorSpace = T.SRGBColorSpace
    map.anisotropy = 4
    map.wrapS = T.MirroredRepeatWrapping
    map.needsUpdate = true
    return map
  }
  release() {
    this.geometries.forEach((g) => g.dispose())
    this.materials.forEach((m) => m.dispose())
    this.textures.forEach((t) => t.dispose())
  }
}
