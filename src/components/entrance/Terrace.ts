import * as T from 'three'
import { gardenLight } from './gardenTime'
import { Studio } from './studio'

// The area in front of and behind the hinges is a single level surface.
// Project the original forecourt onto it from the closed-door viewpoint.
export function terrace(
  s: Studio,
  villa: T.Texture<HTMLImageElement>,
  stone: T.Texture,
  sill: number,
  seam: number,
  unit: number,
  left: number,
  right: number,
) {
  const { naturalWidth: w, naturalHeight: h } = villa.image
  const length = 5.34
  const material = s.mat(
    new T.ShaderMaterial({
      uniforms: {
        night: { value: gardenLight === 'night' ? 1 : 0 },
        villa: { value: villa },
        stone: { value: stone },
        start: { value: 1 },
        angle: { value: 0 },
        origin: { value: new T.Vector2(seam / w, 0.5) },
        extent: { value: new T.Vector2(w * unit, h * unit) },
        hinges: { value: new T.Vector2(left, right) },
        lengthOfTerrace: { value: length },
      },
      vertexShader: `
      varying vec3 world;
      void main(){
        vec4 p=modelMatrix*vec4(position,1.);
        world=p.xyz;
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
      fragmentShader: `
      varying vec3 world;
      uniform sampler2D villa,stone;
      uniform float start,angle,lengthOfTerrace,night;
      uniform vec2 origin,extent,hinges;

      // Shade narrows under each swinging leaf. The radius softens with distance.
      float doorShadow(vec2 p, float hinge, float signX){
        vec2 axis=vec2(signX*cos(angle),sin(angle));
        vec2 v=p-vec2(hinge,0.);
        float d=length(v-axis*clamp(dot(v,axis),0.,abs(hinge)));
        return .46*exp(-12.*d)+.34*exp(-2.8*d);
      }

      void main(){
        vec2 p=vec2(world.x,-world.z);
        float d=p.y;
        // The bottoms of the candle jars and planters extend below the sill
        // in the source. Keep those upright while the paving recedes.
        vec2 atRest=world.xy*(start/max(.01,start-world.z));
        float side=smoothstep(1.25,1.65,abs(atRest.x));
        float base=side*(1.-smoothstep(.34,1.03,-d))*step(d,0.);
        vec2 onWall=cameraPosition.xy+(world.xy-cameraPosition.xy)*
          (cameraPosition.z/max(.01,cameraPosition.z-world.z));
        vec2 uv=origin+mix(atRest,onWall,base)/extent;
        vec3 forecourt=texture2D(villa,uv).rgb;

        // Match the central slab, grout spacing and stone grain across the sill.
        vec2 paver=vec2(.60,.63);
        vec2 cell=(p-vec2(0.,.195))/paver+vec2(.5,0.);
        vec2 id=floor(cell);
        vec2 slab=fract(cell);
        float seed=fract(sin(dot(id,vec2(17.63,59.42)))*232.75);
        vec2 cut=vec2(seed,fract(seed*5.71));
        vec2 grain=p*.54;
        vec3 stoneColor=textureGrad(stone,grain+cut,dFdx(grain),dFdy(grain)).rgb;
        vec2 edge=min(slab,1.-slab)*paver;
        vec2 aa=max(vec2(.001),fwidth(p)*.58);
        vec2 lines=(1.-smoothstep(vec2(.001),.003+aa,edge))*min(vec2(1.),.006/aa);
        float joint=max(lines.x,lines.y);
        float bevel=1.-smoothstep(.002,.009,min(edge.x,edge.y));
        if (d<.195) {
          joint=1.-smoothstep(.002,.011,abs(d-.195));
          bevel=0.;
        }
        vec3 paving=stoneColor*(.92+.13*seed)*(1.-joint*.57+bevel*.08);

        // The sun falls from the lake side across the golden stone.
        float pool=texture2D(stone,p*.19,1.5).g;
        float dappling=smoothstep(.54,.75,pool+.073*sin(p.x*3.+d*1.2)+.042*sin(p.x*13.+d*7.));
        float lit=smoothstep(.12,3.8,d);
        vec3 irradiance=mix(vec3(.46,.393,.432),vec3(1.34,1.28,1.31),.28*lit+.64*dappling);
        float shade=doorShadow(p,hinges.x,1.)+doorShadow(p,hinges.y,-1.);
        float glint=exp(-pow(abs(p.x+.52*d-.14)*2.,2.));
        paving=paving*irradiance*(1.-min(.83,shade)) + vec3(.24,.146,.055)*glint*(.32+dappling);
        paving*=mix(vec3(1.),vec3(.86,.91,1.),night*smoothstep(0.,5.,d));
        // Keep the bases of the pillars and candle jars in the forecourt.
        float across=smoothstep(hinges.x,hinges.x+.02,p.x)*(1.-smoothstep(hinges.y-.02,hinges.y,p.x));
        float beyondSill=mix(smoothstep(0.,.015,d),smoothstep(-.056,.028,d),across);
        vec3 color=mix(forecourt,paving,beyondSill);

        // A narrow, irregular grass edge softens the far end of the paving.
        float blade=texture2D(stone,p*1.47).g;
        float turf=smoothstep(lengthOfTerrace-.26,lengthOfTerrace-.035,d+.26*(blade-.61));
        color*=1.-.38*smoothstep(lengthOfTerrace-.17,lengthOfTerrace-.06,d);
        gl_FragColor=vec4(color,1.-turf);
        #include <colorspace_fragment>
      }`,
      // The lawn overlaps the feathered stone edge at the same elevation.
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -2,
      transparent: true,
      depthWrite: false,
    }),
  )
  const apron = 12
  const mesh = new T.Mesh(s.plane, material)
  mesh.rotation.x = -Math.PI / 2
  mesh.position.set(0, sill, (apron - length) / 2)
  mesh.scale.set(72, apron + length, 1)
  mesh.renderOrder = -1
  return {
    mesh,
    update(start: number, angle: number) {
      material.uniforms.start.value = start
      material.uniforms.angle.value = angle
    },
  }
}
