import * as T from 'three'
import { Studio } from './studio'

interface Landscape {
  panorama: HTMLImageElement
  phone: HTMLImageElement
  meadow: HTMLImageElement
}

export function garden(s: Studio, images: Landscape, grass: T.Texture) {
  const depth = 32
  const view = new T.Group()
  const panorama = s.photo(images.panorama)
  const phone = s.photo(images.phone)
  const illumination = { value: 0 }
  const time = { value: 0 }
  const photo = { value: panorama }
  const vertexShader = `
    varying vec2 st;
    varying vec3 world;
    void main(){
      st=uv;
      vec4 p=modelMatrix*vec4(position,1.);
      world=p.xyz;
      gl_Position=projectionMatrix*viewMatrix*p;
    }`
  const sky = new T.Mesh(
    s.plane,
    s.mat(new T.ShaderMaterial({
      uniforms: { photo, time, illumination },
      vertexShader,
      fragmentShader: `
        varying vec2 st;
        uniform sampler2D photo;
        uniform float time,illumination;
        void main(){
          vec3 light=texture2D(photo,st).rgb;
          // The opposite bank is 72% down both compositions.
          float water=1.-smoothstep(.25,.27,st.y);
          float ripple=sin(st.y*1100.+time*1.8+sin(st.x*132.+time*.44));
          float sparkle=water*smoothstep(.22,.64,light.r)*pow(max(0.,ripple),5.);
          light+=vec3(.084,.061,.034)*sparkle;
          gl_FragColor=vec4(light*(.96+.04*illumination),1.);
          #include <colorspace_fragment>
        }`,
    })),
  )
  const lawn = new T.Mesh(
    s.plane,
    s.mat(new T.ShaderMaterial({
      uniforms: {
        meadow: { value: s.photo(images.meadow) },
        grass: { value: grass },
        depth: { value: depth },
        illumination,
      },
      vertexShader,
      fragmentShader: `
        varying vec3 world;
        uniform sampler2D meadow,grass;
        uniform float depth,illumination;
        void main(){
          // Sample just the grass below the original meadow's shoreline.
          // Keep the shadows and blades fixed to the path in world space.
          vec2 p=vec2(world.x,-world.z);
          float scale=(depth+3.)/(p.y+3.);
          float y=1.-(scale-1.)/((depth+3.)/7.5-1.);
          vec2 uv=vec2(.5+p.x*scale/52.,.355*y);
          vec3 lawn=texture2D(meadow,uv).rgb;
          float nearGrass=1.-smoothstep(depth-3.,depth,p.y);
          float blades=texture2D(grass,p*.34,-.65).g;
          float detail=texture2D(grass,vec2(p.x+p.y,p.x-p.y)*.17,-.4).g;
          lawn*=1.+nearGrass*clamp((blades-.21)*2.6+(detail-.21)*1.37,-.52,.81);
          lawn*=vec3(1.08,1.24,1.25);
          gl_FragColor=vec4(lawn*(.96+.04*illumination),1.);
          #include <colorspace_fragment>
        }`,
    })),
  )
  const front = 4.5
  lawn.rotation.x = -Math.PI / 2
  lawn.scale.set(110, depth - front, 1)
  lawn.position.z = -(front + depth) / 2
  view.add(sky, lawn)

  function update(
    camera: T.PerspectiveCamera,
    portrait: boolean,
    t: number,
    light: number,
    travel: number,
    advance: number,
  ) {
    photo.value = portrait ? phone : panorama
    const image = photo.value.image
    const ratio = image.naturalWidth / image.naturalHeight
    const tangent = Math.tan(T.MathUtils.degToRad(camera.fov / 2))
    if (portrait) {
      // Keep the phone photograph stationary beyond the lawn. Its lower edge
      // sits behind the grass so perspective alone reveals the water.
      const distance = depth * 2
      const top = distance * tangent + 3.8
      const height = Math.max(top + 2.8, (2 * distance * tangent * camera.aspect + 3) / ratio)
      const below = Math.min(0.13 * height, height - top)
      sky.scale.set(height * ratio, height, 1)
      sky.position.set(0, height / 2 - below, -distance)
    } else {
      // Keep the wide panorama framed around the overhead palms.
      const halfHeight = (depth + camera.position.z) * tangent
      const fromBank = halfHeight + camera.position.y - view.position.y
      const width = 2 * halfHeight * camera.aspect
      const zoom = 1 + 0.52 * (0.085 * travel + 0.025 * advance)
      const height = Math.max(fromBank, width / ratio) * zoom
      const below = Math.min(0.128 * height, 0.75 * (height - fromBank))
      sky.scale.set(height * ratio, height, 1)
      sky.position.set(0, height / 2 - below, -depth)
    }
    time.value = t
    illumination.value = light
  }
  return { view, update }
}
