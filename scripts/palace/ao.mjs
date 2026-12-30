// Cosine-weighted hemispherical visibility, baked once into vertex colors.
import {MeshBVH} from 'three-mesh-bvh'
import {BufferGeometry,BufferAttribute,Ray,Vector3,DoubleSide} from 'three'
import fs from 'node:fs'
const input=fs.readFileSync(0), n=input.readUInt32LE()
const pos=new Float32Array(input.buffer,input.byteOffset+4,n*3)
const normals=new Float32Array(input.buffer,input.byteOffset+4+n*12,n*3)
const index=new Uint32Array(input.buffer,input.byteOffset+4+n*24)
const geo=new BufferGeometry()
geo.setAttribute('position',new BufferAttribute(pos,3))
geo.setIndex(new BufferAttribute(index,1))
const bvh=new MeshBVH(geo), output=Buffer.alloc(n)
const ray=new Ray(), normal=new Vector3(), u=new Vector3(), v=new Vector3()
const samples=24
for(let i=0;i<n;i++){
  normal.fromArray(normals,i*3)
  u.set(0,1,0)
  if(Math.abs(normal.y)>.95)u.set(1,0,0)
  u.cross(normal).normalize()
  v.crossVectors(normal,u)
  ray.origin.fromArray(pos,i*3).addScaledVector(normal,.009)
  let occlusion=0
  for(let j=0;j<samples;j++){
    const a=j*2.399963, r=Math.sqrt((j+.5)/samples)
    ray.direction.copy(normal).multiplyScalar(Math.sqrt(1-r*r)).addScaledVector(u,r*Math.cos(a)).addScaledVector(v,r*Math.sin(a))
    const hit=bvh.raycastFirst(ray,DoubleSide,.004,1.35)
    if(hit)occlusion+=1-hit.distance/1.35
  }
  output[i]=Math.round(255*(1-.54*occlusion/samples))
}
fs.writeFileSync(1,output)
