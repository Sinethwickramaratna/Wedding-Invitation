import * as T from 'three'
import { Studio } from './studio'
import { entranceConfig } from '../../config/entranceConfig'

// Keep one rectangular view of the coast, well beyond the walkable garden.
// There is no view-dependent texture projection on the lawn. Its opaque
// area covers the entire aisle, then fades beyond the last bed to the view.
export function coast(
  s: Studio,
  root: T.Group,
  photo: T.Texture<HTMLImageElement>,
  grass: T.Texture,
  floor: number,
) {
  const distance = 55
  const eyeHeight = entranceConfig.camera.end[1]
  const ratio = photo.image.naturalWidth / photo.image.naturalHeight
  const size = new T.Vector2()
  const focus = new T.Vector2()
  const vista = new T.Mesh(
    s.plane,
    s.mat(new T.MeshBasicMaterial({ map: photo, fog: false, toneMapped: false })),
  )
  grass.wrapS = grass.wrapT = T.RepeatWrapping
  const material = s.mat(
    new T.ShaderMaterial({
      uniforms: {
        grass: { value: grass },
      },
      transparent: true,
      depthWrite: false,
      vertexShader: `
      varying vec3 world;
      void main(){
        vec4 p=modelMatrix*vec4(position,1.);
        world=p.xyz;
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
      fragmentShader: `
      varying vec3 world;
      uniform sampler2D grass;
      void main(){
        vec2 ground=world.xz;
        // Round the back corners toward the side beds. All props lie within
        // the fully opaque area, including portrait layouts.
        float radius=length(ground*vec2(1.34,1.));
        float coverage=1.-smoothstep(15.35,21.25,radius);
        vec3 blades=texture2D(grass,ground*.49).rgb;
        vec3 clumps=texture2D(grass,ground.yx*.178).rgb;
        float grain=clamp((blades.g*.73+clumps.g*.27)*5.15,.21,2.5);
        float lane=ground.y+ground.x*.57;
        float mottling=texture2D(grass,ground*.081,3.).g;
        float sun=.51+.19*sin(lane*1.52+14.*mottling)+.12*cos(lane*3.48+ground.x*.7)+.10*sin(lane*6.3);
        float openSky=smoothstep(1.,12.,-ground.y);
        sun=clamp(sun*(.65+openSky*.66)-.20*smoothstep(2.2,6.,abs(ground.x)),0.,1.);
        vec3 lawn=mix(vec3(.021,.021,.004),vec3(.146,.11,.017),sun)*grain;
        gl_FragColor=vec4(lawn,coverage);
        #include <colorspace_fragment>
      }`,
    }),
  )
  const lawn = new T.Mesh(s.plane, material)
  // Draw under transparent contact shadows and glass, after the opaque vista.
  lawn.renderOrder = -2
  lawn.rotation.x = -Math.PI / 2
  lawn.position.set(0, floor, -10.8)
  lawn.scale.set(34, 21.4, 1)
  root.add(lawn, vista)

  return (aspect: number, portrait: number) => {
    // Scale both dimensions together, once per viewport. Never zoom in response to scrolling.
    const height = 56 * Math.max(1, aspect / 1.78)
    size.set(height * ratio, height)
    focus.set(-size.x * 0.039 * portrait, eyeHeight + height * 0.049)
    vista.position.set(focus.x, focus.y, -distance)
    vista.scale.set(size.x, size.y, 1)
  }
}
