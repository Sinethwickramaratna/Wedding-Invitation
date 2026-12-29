import * as T from 'three'
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js'
import letters from '../../assets/entrance/lettering.json'
import { canvasMap, Studio } from './studio'

// The outlines are local, pre-shaped Great Vibes and Cormorant Garamond lettering.
function line(s: Studio, paths: string[], width: number, depth: number, bevel: number, curveSegments = 3) {
  const markup = paths.map((d) => '<path d="' + d + '"/>').join('')
  const svg = new SVGLoader().parse('<svg xmlns="http://www.w3.org/2000/svg">' + markup + '</svg>')
  const shapes = svg.paths.flatMap((path) => SVGLoader.createShapes(path))
  const geo = s.geo(
    new T.ExtrudeGeometry(shapes, {
      depth,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 1,
      curveSegments,
    }),
  )
  geo.computeBoundingBox()
  const bounds = geo.boundingBox!
  const scale = width / (bounds.max.x - bounds.min.x)
  geo.userData.outline = { paths, scale, center: bounds.getCenter(new T.Vector3()) }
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
    void main(){float a=1.-smoothstep(.13,.5,length(vUv-.5));gl_FragColor=vec4(.034,.051,.085,a*opacity);}`,
    }),
  )
  const halo = new T.Mesh(s.plane, veil)
  halo.scale.set(2.12, 1.48, 1)
  halo.position.y = 0.035
  halo.renderOrder = 11
  root.add(halo)
  const sweep = { value: -1 }
  const pulse = { value: 0 }
  const gold = s.mat(
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      depthTest: false,
      uniforms: { fade: { value: 0 }, sweep, pulse },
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
      uniform float pulse;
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
        metal+=vec3(.38,.19,.045)*(pulse*.48+glint);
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
    return { shadow, mesh }
  }
  const script = add(line(s, letters.Wedding, 1, 1.1, 0.36), 0, 0.075)
  const subtitle = add(line(s, letters.INVITATION, 0.765, 2, 0.62), 0, -0.163)

  // Blur the actual letter outlines once. Only the light intensity changes per frame.
  const mask = document.createElement('canvas')
  mask.width = 768
  mask.height = 384
  const ctx = mask.getContext('2d')!
  for (const { mesh } of [script, subtitle]) {
    const { paths, center, scale } = mesh.geometry.userData.outline
    ctx.setTransform(640, 0, 0, 640, 384, 192 - 640 * (mesh.position.y - 0.03))
    ctx.scale(scale, scale)
    ctx.translate(-center.x, -center.y)
    for (const blur of [8, 21]) {
      ctx.shadowBlur = blur
      ctx.shadowColor = 'white'
      for (const path of paths) ctx.fill(new Path2D(path))
    }
  }
  const glow = s.mat(new T.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending,
    uniforms: { mask: { value: s.tex(new T.CanvasTexture(mask)) }, sweep, pulse, fade: gold.uniforms.fade },
    vertexShader: veil.vertexShader,
    fragmentShader: `
      varying vec2 vUv;
      uniform sampler2D mask;
      uniform float sweep, pulse, fade;
      void main(){
        float d = (vUv.x-.5)*1.2 + .42*(vUv.y-.5)*.6 - sweep;
        float intensity = .13 + .46*pulse + .72*exp(-42.*d*d);
        gl_FragColor = vec4(1.,.64,.21,texture2D(mask,vUv).a*fade*intensity);
      }`,
  }))
  const bloom = new T.Mesh(s.plane, glow)
  bloom.scale.set(1.2, 0.6, 1)
  bloom.position.y = 0.03
  bloom.renderOrder = 11.5
  root.add(bloom)

  // Cast the rings and botanical flourishes in the same gold as the type.
  const band = s.geo(new T.TorusGeometry(0.048, 0.005, 10, 64))
  const sprig = line(s, [
    'M0 0 C68 7 116 -56 223 -21 C118 -50 66 14 0 0Z',
    'M30 0 Q48 -36 80 -41 Q61 -10 30 0Z',
    'M75 -14 Q90 -48 129 -58 Q108 -25 75 -14Z',
    'M118 -27 Q147 -55 177 -50 Q149 -28 118 -27Z',
    'M165 -32 Q207 -45 242 -18 Q207 -19 165 -32Z',
    'M45 -4 Q80 -7 108 13 Q71 15 45 -4Z',
    'M96 -21 Q140 -26 159 -6 Q132 -3 96 -21Z',
    'M151 -31 Q181 -29 196 -9 Q171 -12 151 -31Z',
  ], 0.233, 1.6, 0.45, 10)
  const flourish = line(s, [
    'M0 17 C55 -48 131 37 247 -14 C143 46 60 -35 0 17Z',
    'M32 -2 C95 -30 111 39 75 29 C58 23 72 5 82 16 C69 12 70 26 81 26 C106 22 80 -19 32 -2Z',
  ], 0.247, 1.6, 0.45, 18)
  const star = line(s, ['M0 -28 Q3 -4 19 0 Q3 4 0 28 Q-3 4 -19 0 Q-3 -4 0 -28Z'], 0.038, 1, 0.4, 8)
  const rail = line(s, ['M0 0 L72 -2 L72 2Z'], 0.07, 1, 0.3)
  const diamond = s.geo(new T.OctahedronGeometry(0.011))
  add(star, 0, 0.424)
  add(star, 0, -0.272)
  const ornaments = [-1, 1].map((sign) => {
    const mirror = (geo: T.BufferGeometry) => sign > 0 ? geo : s.geo(geo.clone().rotateY(Math.PI))
    const ring = add(band, sign * 0.031, 0.341)
    const branch = add(mirror(sprig), sign * 0.211, 0.357)
    const curl = add(mirror(flourish), sign * 0.147, -0.268)
    add(mirror(rail), -sign * 0.458, -0.163)
    add(diamond, sign * 0.405, -0.163)
    return { sign, ring, branch, curl }
  })

  const flare = s.tex(canvasMap(128, (ctx) => {
    const light = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
    light.addColorStop(0, '#fffbea')
    light.addColorStop(0.22, '#ffcb6480')
    light.addColorStop(1, '#ffa52900')
    ctx.fillStyle = light
    ctx.fillRect(0, 0, 128, 128)
    ctx.fillStyle = '#fffbe7'
    ctx.fill(new Path2D('M64 0 Q67 60 112 64 Q67 68 64 128 Q61 68 16 64 Q61 60 64 0'))
  }))
  const sparks = [
    [0, 0.424], [-0.405, -0.163], [0.064, 0.376], [0, -0.272], [0.405, -0.163],
  ].map(([x, y]) => {
    const spark = new T.Mesh(s.plane, s.mat(new T.MeshBasicMaterial({
      map: flare, transparent: true, blending: T.AdditiveBlending,
      depthWrite: false, depthTest: false, toneMapped: false,
    })))
    spark.position.set(x, y, 0)
    spark.renderOrder = 14
    root.add(spark)
    return spark
  })
  let start: number | undefined
  return {
    root,
    update(camera: T.PerspectiveCamera, progress: number, scroll: number, t: number, quiet: boolean) {
      const fade =
        T.MathUtils.smoothstep(progress, 0.93, 1) * (1 - T.MathUtils.smoothstep(scroll, 0.11, 0.8))
      root.visible = fade > 0.001
      if (!root.visible) return
      start ??= t
      const elapsed = t - start
      const join = quiet ? 1 : T.MathUtils.smootherstep(elapsed, 0, 0.92)
      const open = quiet ? 1 : T.MathUtils.smootherstep(elapsed, 0.28, 1.36)
      for (const { sign, ring, branch, curl } of ornaments) {
        ring.mesh.position.x = sign * (0.031 + 0.065 * (1 - join))
        ring.shadow.position.x = ring.mesh.position.x + 0.002
        branch.shadow.scale.x = branch.mesh.scale.x = open
        curl.shadow.scale.x = curl.mesh.scale.x = open
      }
      sparks.forEach((spark, i) => {
        const phase = ((elapsed + 6 - i * 1.2) % 6) - 1.1
        const strength = quiet ? 0 : Math.exp(-phase * phase * 12)
        spark.visible = strength > 0.01
        spark.material.opacity = fade * strength * 0.85
        const size = i === 1 || i === 4 ? 0.064 : 0.115
        spark.scale.setScalar(size * (0.35 + 0.65 * strength))
        spark.rotation.z = phase * 0.7
      })
      const height = 2 * Math.tan(T.MathUtils.degToRad(camera.fov / 2))
      const width = Math.min(0.92, camera.aspect * 0.9) * height
      const portrait = T.MathUtils.smoothstep(1 - camera.aspect, 0, 0.34)
      const lift = T.MathUtils.lerp(-0.035, 0.014, portrait)
      root.position
        .set(0, height * (lift + 0.072 * scroll), -1)
        .applyQuaternion(camera.quaternion)
        .add(camera.position)
      root.quaternion.copy(camera.quaternion)
      if (!quiet) root.rotateY(0.012 * Math.sin(elapsed * 0.65))
      root.scale.setScalar(width * (0.96 + 0.04 * fade))
      veil.uniforms.opacity.value = fade * 0.36
      edge.opacity = fade * 0.72
      gold.uniforms.fade.value = fade
      pulse.value = quiet ? 0 : 0.5 - 0.5 * Math.cos(elapsed * 1.42)
      sweep.value = quiet ? -1 : (elapsed % 6) * 0.49 - 0.86
    },
  }
}
