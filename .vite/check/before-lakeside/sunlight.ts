import * as T from 'three'
import { canvasMap, seeded, Studio } from './studio'

// The leaves belong to a tree outside the portico. Project their soft penumbra
// in world space so a rotating panel passes through the same patch of light.
export function porticoLight(s: Studio, outer: T.Group) {
  const random = seeded(106)
  const shade = s.tex(
    canvasMap(512, (ctx) => {
      ctx.fillStyle = '#fff'
      ctx.fillRect(0, 0, 512, 512)
      ctx.filter = 'blur(4.5px)'
      for (let i = 0; i < 32; i++) {
        const x = random() * 542 - 10,
          y = random() * 520 - 10
        if (x > 180 && x < 332 && y > 160 && y < 439) continue
        for (let j = 0; j < 29; j++) {
          ctx.fillStyle = 'rgba(22,13,6,.43)'
          ctx.beginPath()
          ctx.ellipse(
            x + (random() - 0.5) * 113,
            y + (random() - 0.5) * 90,
            4 + random() * 14,
            2 + random() * 6,
            random() * Math.PI,
            0,
            Math.PI * 2,
          )
          ctx.fill()
        }
      }
    }),
  )
  shade.wrapS = shade.wrapT = T.MirroredRepeatWrapping
  const shift = new T.Vector2()
  const processed = new Set<T.Material>()
  outer.traverse((object) => {
    if (!(object instanceof T.Mesh)) return
    const mat = object.material
    if (!(mat instanceof T.MeshStandardMaterial) || mat.transparent || processed.has(mat)) return
    processed.add(mat)
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.porticoShade = { value: shade }
      shader.uniforms.shadowShift = { value: shift }
      shader.vertexShader =
        'varying vec3 porticoPosition;\n' +
        shader.vertexShader.replace(
          '#include <project_vertex>',
          `
       #include <project_vertex>
       vec4 localPoint=vec4(transformed,1.);
       #ifdef USE_INSTANCING
         localPoint=instanceMatrix*localPoint;
       #endif
       porticoPosition=(modelMatrix*localPoint).xyz;
     `,
        )
      shader.fragmentShader =
        'uniform sampler2D porticoShade; uniform vec2 shadowShift; varying vec3 porticoPosition;\n' +
        shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
       vec3 p=porticoPosition;
       vec2 uvSun=vec2((p.x+.85*p.z)*.102+.5,(p.y-1.09*p.z)*.158+.12);
       float leaves=texture2D(porticoShade,uvSun+shadowShift).r;
       float shelter=1.-.27*smoothstep(3.45,5.3,p.y);
       float softSun=mix(.54,1.19,leaves)*shelter;

       // Ambient occlusion beneath the flower arch, at the jambs and in the
       // door reveal. This softness complements the direct light's shadow map.
       vec2 arch=vec2(p.x-.10,max(0.,p.y-3.76))/vec2(1.63,1.04);
       float recess=1.-smoothstep(.08,.40,p.z);
       float garland=1.-smoothstep(.05,.34,abs(length(arch)-1.));
       float lintel=exp(-abs(p.y-3.73)*11.)*(1.-smoothstep(1.25,1.65,abs(p.x)));
       float jamb=exp(-abs(abs(p.x)-1.24)*9.)*(1.-smoothstep(3.7,4.1,p.y));
       float base=exp(-abs(p.y-.18)*12.);
       softSun*=1.-recess*min(.56,.41*garland+.31*lintel+.24*jamb+.36*base);
       // A soft pool of shade below the overhang falls away towards the forecourt.
       float paving=1.-smoothstep(.18,.26,p.y);
       softSun*=1.-.46*paving*exp(-max(0.,p.z-.36)*.84);
       float roof=smoothstep(5.10,5.24,p.y);
       softSun=mix(softSun,.88+.24*smoothstep(.5,2.8,p.z),roof);
       
       float weight=smoothstep(-1.6,-.15,p.z);
       outgoingLight*=mix(1.,softSun,weight);
       #include <opaque_fragment>
     `,
        )
    }
  })
  return (t: number) => shift.set(0.005 * Math.sin(0.47 * t), 0.004 * Math.sin(0.82 * t))
}
