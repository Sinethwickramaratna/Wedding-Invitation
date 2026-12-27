import * as T from 'three'
import { Studio } from './studio'

// Relief is built along the original camera rays, so the wood grain lines
// up with every moulding at rest. Once unlatched it moves with the hinge.
export function finish(s: Studio, map: T.Texture, hinge: number, handle: T.Vector2) {
  return s.mat(
    new T.ShaderMaterial({
      uniforms: {
        photo: { value: map },
        distanceAtRest: { value: 1 },
        pivot: { value: hinge },
        handle: { value: handle },
        opening: { value: 0 },
        glint: { value: 0 },
        time: { value: 0 },
      },
      vertexShader: `
      varying vec2 st;
      varying float turn;
      uniform float distanceAtRest,pivot;
      void main(){
        st=uv;
        vec3 p=position;
        p.xy-=(p.xy+vec2(pivot,0.))*p.z/distanceAtRest;
        turn=1.-abs((normalMatrix*vec3(0.,0.,1.)).z);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
      fragmentShader: `
      uniform sampler2D photo;
      uniform float opening,glint,time;
      uniform vec2 handle;
      varying vec2 st;
      varying float turn;
      void main(){
        vec3 light=texture2D(photo,st).rgb;
        vec2 d=(st-handle)/vec2(.019,.039);
        float shine=exp(-dot(d,d));
        float warmth=sin(time*.66+st.x*17.)*sin(st.y*31.-time*.34);
        float edge=smoothstep(.5,.69,abs(st.x-.5));
        light*= (1.+.026*warmth)*(1.-edge*.7);
        light*=1.-.39*turn-.09*opening;
        light+=vec3(1.,.66,.22)*shine*glint;
        gl_FragColor=vec4(light,1.);
        #include <colorspace_fragment>
      }`,
    }),
  )
}
