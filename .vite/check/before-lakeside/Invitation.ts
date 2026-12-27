import * as T from 'three'
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js'
import letters from '../../assets/entrance/lettering.json'
import { entranceConfig } from '../../config/entranceConfig'
import { Studio } from './studio'

// The outlines are local, pre-shaped Great Vibes and Cormorant Garamond lettering.
function line(s: Studio, paths: string[], width: number, depth: number, bevel: number) {
  const markup = paths.map((d) => '<path d="' + d + '"/>').join('')
  const svg = new SVGLoader().parse('<svg xmlns="http://www.w3.org/2000/svg">' + markup + '</svg>')
  const shapes = svg.paths.flatMap((path) => SVGLoader.createShapes(path))
  const geo = s.geo(
    new T.ExtrudeGeometry(shapes, {
      depth,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 1,
      curveSegments: 3,
    }),
  )
  geo.computeBoundingBox()
  const scale = width / (geo.boundingBox!.max.x - geo.boundingBox!.min.x)
  geo.center().rotateX(Math.PI).scale(scale, scale, scale)
  return geo
}

export function invitation(s: Studio, scene: T.Scene) {
  const root = new T.Group()
  scene.add(root)
  const veil = s.mat(
    new T.ShaderMaterial({
      transparent: true,
      depthTest: false,
      depthWrite: false,
      uniforms: { opacity: { value: 0 } },
      vertexShader: `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 vUv;uniform float opacity;
    void main(){float a=1.-smoothstep(.13,.5,length(vUv-.5));gl_FragColor=vec4(.105,.047,.022,a*opacity);}`,
    }),
  )
  const halo = new T.Mesh(s.plane, veil)
  halo.scale.set(2.35, 1.45, 1)
  halo.position.y = -0.055
  halo.renderOrder = 11
  root.add(halo)
  const gold = s.mat(
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      depthTest: false,
      uniforms: { fade: { value: 0 }, sweep: { value: 0 } },
      vertexShader: `
      varying vec3 face;
      varying vec3 point;
      void main(){
        face=normalize(normalMatrix*normal);
        point=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `
      uniform float fade;
      uniform float sweep;
      varying vec3 face;
      varying vec3 point;
      void main(){
        vec3 n=normalize(face);
        float stripe=point.y*16.+point.x*1.1;
        float gloss=.5+.5*sin(stripe*.92+.9);
        float light=dot(n,normalize(vec3(-.4,.72,.6)));
        float glint=exp(-100.*pow(abs(point.x+.42*point.y-sweep),2.));
        vec3 metal=mix(vec3(.52,.235,.055),vec3(1.,.79,.36),gloss);
        metal+=vec3(.23,.32,.49)*(smoothstep(.80,1.,gloss)+glint);
        metal*=.28+1.15*max(0.,light);
        metal+=pow(max(0.,light),9.)*vec3(.9,.87,.75);
        gl_FragColor=vec4(metal,fade);
        #include <colorspace_fragment>
      }`,
    }),
  )
  const edge = s.mat(
    new T.MeshBasicMaterial({
      color: '#472309',
      transparent: true,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    }),
  )
  function add(geo: T.BufferGeometry, x: number, y: number) {
    // Only the flat cap casts the lettering shadow. Skip the bevels and side walls.
    let silhouette = geo
    if (geo instanceof T.ExtrudeGeometry) {
      silhouette = s.geo(new T.BufferGeometry())
      silhouette.setAttribute('position', geo.attributes.position)
      const faces: number[] = []
      for (const { materialIndex, start, count } of geo.groups) {
        if (materialIndex !== 0) continue
        for (let i = start; i < start + count; i += 3) {
          if (geo.attributes.normal.getZ(i) > 0.99) faces.push(i, i + 1, i + 2)
        }
      }
      silhouette.setIndex(faces)
    }
    const shadow = new T.Mesh(silhouette, edge)
    shadow.position.set(x + 0.002, y - 0.0038, -0.01)
    shadow.renderOrder = 12
    const mesh = new T.Mesh(geo, gold)
    mesh.position.set(x, y, 0)
    mesh.renderOrder = 13
    root.add(shadow, mesh)
  }
  add(line(s, letters.Wedding, 1, 0.95, 0.25), 0, 0.053)
  add(line(s, letters.INVITATION, 0.654, 2, 0.48), 0, -0.142)
  add(line(s, letters[entranceConfig.wedding.couple], 0.87, 3, 0.52), 0, -0.27)
  const rail = s.geo(new T.BoxGeometry(0.108, 0.0025, 0.003))
  const diamond = s.geo(new T.OctahedronGeometry(0.01))
  for (const sign of [-1, 1]) {
    add(rail, sign * 0.428, -0.142)
    add(diamond, sign * 0.36, -0.142)
  }
  return {
    root,
    update(camera: T.PerspectiveCamera, progress: number, scroll: number, t: number) {
      const fade =
        T.MathUtils.smoothstep(progress, 0.93, 1) * (1 - T.MathUtils.smoothstep(scroll, 0.05, 0.36))
      root.visible = fade > 0.001
      if (!root.visible) return
      const height = 2 * Math.tan(T.MathUtils.degToRad(camera.fov / 2))
      const width = Math.min(0.71, camera.aspect * 0.81) * height
      const portrait = T.MathUtils.smoothstep(1 - camera.aspect, 0, 0.34)
      const lift = T.MathUtils.lerp(-0.025, 0.018, portrait)
      root.position
        .set(0, height * (lift + 0.16 * scroll), -1)
        .applyQuaternion(camera.quaternion)
        .add(camera.position)
      root.quaternion.copy(camera.quaternion)
      root.rotateY(0.012 * Math.sin(t * 0.65))
      root.scale.setScalar(width * (0.96 + 0.04 * fade))
      veil.uniforms.opacity.value = fade * 0.51
      edge.opacity = fade * 0.9
      gold.uniforms.fade.value = fade
      gold.uniforms.sweep.value = ((t * 0.34) % 2.3) - 1.15
    },
  }
}
