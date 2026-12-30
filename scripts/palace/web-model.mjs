// Generate the invitation LOD from the editable PBR master. The camera can orbit
// freely, so bake only view-independent lighting into two vertex color sets.
import fs from 'node:fs'
import { MeshoptSimplifier as simplify } from 'meshoptimizer'
import { BufferGeometry, BufferAttribute, DoubleSide, Ray, Vector3 } from 'three'
import { MeshBVH } from 'three-mesh-bvh'
const dir = new URL('../../public/models/', import.meta.url)
const src = fs.readFileSync(new URL('grand-palace.glb',dir))
const end = 20 + src.readUInt32LE(12)
const original = JSON.parse(src.toString('utf8',20,end))
const data = id => {
  const v=original.bufferViews[id]
  return src.subarray(end+8+v.byteOffset,end+8+v.byteOffset+v.byteLength)
}
function read(id) {
  const a=original.accessors[id], b=data(a.bufferView)
  const Type=({5126:Float32Array,5123:Uint16Array,5121:Uint8Array})[a.componentType]
  return new Type(b.buffer,b.byteOffset,b.length/Type.BYTES_PER_ELEMENT)
}
const gltf={asset:{version:'2.0'},scene:0,scenes:[{nodes:[]}],nodes:[],meshes:[],
  extensionsUsed:['KHR_materials_unlit'],materials:[],textures:[],images:[],accessors:[],bufferViews:[]}
let size=0
const chunks=[]
function view(a){
  const b=Buffer.from(a.buffer,a.byteOffset,a.byteLength)
  chunks.push(b,Buffer.alloc(-b.length & 3))
  const i=gltf.bufferViews.push({buffer:0,byteLength:b.length,byteOffset:size})-1
  size+=(b.length+3)&~3
  return i
}
function attribute(a,dim,extra={}){
  return gltf.accessors.push({bufferView:view(a),count:a.length/dim,
    type:['','SCALAR','VEC2','VEC3','VEC4'][dim],
    componentType:a instanceof Float32Array?5126:a instanceof Uint16Array?5123:5121,...extra})-1
}
for (const mat of original.materials){
  const p=mat.pbrMetallicRoughness, info={}
  if(p.baseColorTexture){
    const image=original.images[original.textures[p.baseColorTexture.index].source]
    gltf.images.push({...image,bufferView:view(data(image.bufferView))})
    info.baseColorTexture={index:gltf.textures.push({source:gltf.images.length-1})-1}
  }
  gltf.materials.push({name:mat.name,extensions:{KHR_materials_unlit:{}},doubleSided:mat.doubleSided,pbrMetallicRoughness:info})
}
await simplify.ready
const parts=[],points=[],triangles=[]
for(const {name,mesh,translation} of original.nodes){
  if(mesh===undefined)continue
  const primitives=[]
  gltf.scenes[0].nodes.push(gltf.nodes.push({name,mesh:gltf.meshes.push({primitives})-1})-1)
  for(const p of original.meshes[mesh].primitives){
    const {POSITION,NORMAL,TEXCOORD_0,COLOR_0}=p.attributes
    const pos=read(POSITION),normal=read(NORMAL),uv=read(TEXCOORD_0),ao=read(COLOR_0)
    let indices=Uint32Array.from(read(p.indices))
    if(p.material===11){
      // Weld duplicate texture seams on small sculptures before decimation.
      const weld=new Map()
      indices=indices.map(i=>{
        const key=[0,1,2].map(k=>Math.round(pos[3*i+k]*100000)).join()
        if(!weld.has(key))weld.set(key,i)
        return weld.get(key)
      })
      ;[indices]=simplify.simplify(indices,pos,3,4800*3,.012)
    }
    const [remap,count]=simplify.compactMesh(indices)
    const xyz=new Float32Array(count*3), tex=new Float32Array(count*2), ids=new Uint32Array(count)
    const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity]
    for(let i=0;i<remap.length;i++){
      const j=remap[i]
      if(j>=count)continue
      ids[j]=i
      for(let k=0;k<3;k++){
        xyz[j*3+k]=pos[3*i+k]+translation[k]
        min[k]=Math.min(min[k],xyz[j*3+k])
        max[k]=Math.max(max[k],xyz[j*3+k])
      }
      tex.set(uv.subarray(i*2,i*2+2),j*2)
    }
    const base=points.length/3
    for(const v of xyz)points.push(v)
    for(const i of indices)triangles.push(base+i)
    const attrs={POSITION:attribute(xyz,3,{min,max})}
    if(gltf.materials[p.material].pbrMetallicRoughness.baseColorTexture)attrs.TEXCOORD_0=attribute(tex,2)
    primitives.push({material:p.material,attributes:attrs,indices:attribute(Uint16Array.from(indices),1)})
    parts.push({attrs,normal,ao,ids,xyz,m:p.material,translation})
  }
}
const geom=new BufferGeometry()
geom.setAttribute('position',new BufferAttribute(Float32Array.from(points),3))
geom.setIndex(triangles)
const bvh=new MeshBVH(geom)
const sun=new Vector3(.5,.85,.72).normalize(),ray=new Ray(new Vector3(),sun)
const clamp=x=>Math.max(0,Math.min(1,x))
const gaussian=x=>Math.exp(-x*x)
// Material tints, in the order of the PBR master.
const palette = [
  [1,.89,.76], [1,.99,.94], [1,.65,.25], [1,.72,.51],
  [1,.8,.74], [.69,.84,1], [1,1,1], [1,.9,.56],
  [1,1,1], [.38,.68,1], [.48,1,.77], [1,.97,.91], [1,.87,.68],
]
const normal=new Vector3()
for(const {attrs,normal:n,ao,ids,xyz,m,translation} of parts){
  const day=new Uint8Array(ids.length*4),night=new Uint8Array(day.length)
  const base=original.materials[m].pbrMetallicRoughness.baseColorFactor??[1,1,1]
  ids.forEach((i,j)=>{
    const x=Math.abs(xyz[3*j]),y=xyz[3*j+1],z=xyz[3*j+2]
    normal.fromArray(n,3*i)
    ray.origin.fromArray(xyz,3*j).addScaledVector(normal,.012)
    const direct=Math.max(0,normal.dot(sun))*(bvh.raycastFirst(ray,DoubleSide,.005,32)?0:1)
    const shade=ao[4*i]/255
    const fill=.67+.13*normal.y
    const col=Math.min(Math.abs(x-1.69),Math.abs(x-4.8))
    let gold=0
    if(z>2.8 && z<4.4 && y>4.14){
      gold+=gaussian(col/.58)*(.25+1.35*gaussian((y-5.6)/2)+.52*gaussian((y-11.97)/1.1))*(.68+.32*normal.z)
    }
    if(m===11)gold+=.55+.33*normal.z+.36*gaussian((y-translation[1]-.5)/.55)
    if(z>-.2 && z<.55 && y>4)gold+=.43*gaussian((y-10.32)/1.25)+.42*gaussian(x/1.7)*gaussian((y-5)/3)
    if(z>4 && y<4.15)gold+=.72*gaussian((x-8.6)/1.15)*gaussian((y-1.5)/1.2)
    if(m===5)gold+=.42*gaussian((x-4.3)/.68)
    const violet=gaussian((y-11.8)/1.35)*(.4+.6*gaussian(x/5))
    const blue=gaussian((y-3.7)/2)*gaussian((x-8)/2)
    for(let k=0;k<3;k++){
      const pigment=base[k]*shade*palette[m][k]
      let d=pigment*(fill*[.90,.96,1][k]+direct*[.74,.62,.46][k])
      let v=pigment*((fill+direct*.43)*[.083,.158,.41][k]+gold*[1,.49,.126][k]
        +violet*[.29,.065,.26][k]+blue*[.012,.185,.32][k])
      if(m===1 && y>10 && normal.y<.35) d*=[1,.83,.58][k]
      if(m===6){
        const sky=clamp((y-4)/6.4)
        d=[.22,.55,.69][k]*(1-sky)+[.045,.27,.50][k]*sky
        v=[1,.44,.094][k]*(.85+.15*Math.cos(1.2*x+1.9*z+y))
      }
      if(m===10){d*=1.38;v+=pigment*.45}
      if(m===3){v+=pigment*.62}
      if(m===5){d+=.024*Math.max(0,normal.y);v+=[.009,.015,.045][k]*Math.max(0,normal.y)}
      if(m===8){d=[1,.64,.21][k];v=[1,.83,.38][k]}
      if(m===7)v+=base[k]*.46
      day[j*4+k]=Math.round(255*clamp(d))
      night[j*4+k]=Math.round(255*clamp(v))
    }
    day[4*j+3]=night[4*j+3]=255
  })
  attrs.COLOR_0=attribute(day,4,{normalized:true})
  attrs._NIGHT=attribute(night,4,{normalized:true})
}
gltf.buffers=[{byteLength:size}]
const json=Buffer.from(JSON.stringify(gltf))
const padded=Buffer.concat([json,Buffer.alloc(-json.length&3,32)])
const ints=(...nums)=>Buffer.from(new Uint32Array(nums).buffer)
const file=Buffer.concat([ints(0x46546c67,2,28+padded.length+size,padded.length,0x4e4f534a),padded,ints(size,0x004e4942),...chunks])
fs.writeFileSync(new URL('palace-web.glb',dir),file)
console.log(file.length,'bytes',triangles.length/3,'triangles')
