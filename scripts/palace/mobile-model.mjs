// Run after web-model.mjs. At phone scale fine material grain is subpixel.
// Fold its average albedo into both lighting sets, retaining the same silhouette.
import fs from 'node:fs'
import { MeshoptSimplifier as simplify } from 'meshoptimizer'
const dir = new URL('../../public/models/', import.meta.url)
const input = fs.readFileSync(new URL('palace-web.glb', dir))
const end = 20 + input.readUInt32LE(12)
const src = JSON.parse(input.toString('utf8', 20, end))
function read(id) {
  const a = src.accessors[id]
  const b = src.bufferViews[a.bufferView]
  const Type = ({5126:Float32Array,5123:Uint16Array,5121:Uint8Array})[a.componentType]
  return new Type(input.buffer, input.byteOffset + end + 8 + b.byteOffset, b.byteLength / Type.BYTES_PER_ELEMENT)
}
const albedo = {
  0:[244,233,214],1:[255,246,226],3:[118,54,27],5:[35,34,39],
  7:[247,181,78],9:[88,92,103],11:[242,220,181],12:[206,187,163],
}
await simplify.ready
simplify.useExperimentalFeatures = true
const positions=[], colors=[], nights=[], triangles=[]
const unique = new Map()
const min=[Infinity,Infinity,Infinity], max=[-Infinity,-Infinity,-Infinity]
const scale=2048
for(const {name,mesh} of src.nodes){
  for(const {attributes:a,indices,material:m} of src.meshes[mesh].primitives){
    const pos=read(a.POSITION), day=read(a.COLOR_0), night=read(a._NIGHT)
    let ix=Uint32Array.from(read(indices))
    const statue=m===11
    const ratio=statue ? .14 : m===0 ? .31 : m===1 ? .44 : name==='Planting' ? .4 : 1
    if(ratio<1){
      const target=3*Math.ceil(ratio*ix.length/3)
      const error=statue ? .045 : name==='Planting' ? .029 : .022
      if(m===0){
        // Keep shadow edges across planar walls even when they carry
        // no geometric error. Use both light sets to guide simplification.
        const lighting=new Float32Array(pos.length/3*2)
        for(let i=0;i<pos.length/3;i++){
          lighting[2*i]=day[i*4]/255
          lighting[2*i+1]=night[i*4]/255
        }
        ;[ix]=simplify.simplifyWithAttributes(ix,pos,3,lighting,2,[.32,.32],null,target,error,['ErrorAbsolute'])
      } else {
        ;[ix]=simplify.simplify(ix,pos,3,target,error,statue ? ['Prune','ErrorAbsolute'] : ['ErrorAbsolute'])
      }
    }
    const tint=(albedo[m]??[255,255,255]).map(v=>Math.pow(v/255,2.2))
    const remap=new Map()
    for(const i of ix){
      if(!remap.has(i)){
        const point=[0,1,2].map(k=>Math.round(pos[3*i+k]*scale))
        const light=values=>tint.map((v,k)=>Math.round(values[i*4+k]*v))
        const rgb=light(day), dusk=light(night)
        const key=[...point,...rgb,...dusk].join()
        if(!unique.has(key)){
          unique.set(key,positions.length/4)
          positions.push(...point,0)
          colors.push(...rgb,255)
          nights.push(...dusk,255)
          point.forEach((v,k)=>{min[k]=Math.min(min[k],v);max[k]=Math.max(max[k],v)})
        }
        remap.set(i,unique.get(key))
      }
      triangles.push(remap.get(i))
    }
  }
}
const count=positions.length/4
if(count>65535 || Math.max(...max)>32767 || Math.min(...min)<-32768)throw Error('mobile mesh exceeds 16-bit range')
const views=[],chunks=[],accessors=[]
let size=0
function add(data,type,componentType,extra={}){
  const b=Buffer.from(data.buffer)
  const view={buffer:0,byteOffset:size,byteLength:b.length}
  if(type==='VEC3')view.byteStride=8
  const bufferView=views.push(view)-1
  const padding=Buffer.alloc(-b.length&3)
  chunks.push(b,padding)
  size+=b.length+padding.length
  return accessors.push({bufferView,componentType,type,count:type==='SCALAR'?data.length:count,...extra})-1
}
const attributes={
  POSITION:add(Int16Array.from(positions),'VEC3',5122,{min,max}),
  COLOR_0:add(Uint8Array.from(colors),'VEC4',5121,{normalized:true}),
  _NIGHT:add(Uint8Array.from(nights),'VEC4',5121,{normalized:true}),
}
const indices=add(Uint16Array.from(triangles),'SCALAR',5123)
const gltf={asset:{version:'2.0'},scene:0,scenes:[{nodes:[0]}],
  nodes:[{mesh:0,name:'Palace',scale:Array(3).fill(1/scale)}],
  extensionsUsed:['KHR_materials_unlit','KHR_mesh_quantization'],extensionsRequired:['KHR_mesh_quantization'],
  materials:[{extensions:{KHR_materials_unlit:{}},doubleSided:true}],
  meshes:[{primitives:[{attributes,indices,material:0}]}],accessors,bufferViews:views,buffers:[{byteLength:size}]}
const json=Buffer.from(JSON.stringify(gltf))
const padded=Buffer.concat([json,Buffer.alloc(-json.length&3,32)])
const ints=(...nums)=>Buffer.from(new Uint32Array(nums).buffer)
const file=Buffer.concat([ints(0x46546c67,2,28+padded.length+size,padded.length,0x4e4f534a),padded,ints(size,0x004e4942),...chunks])
fs.writeFileSync(new URL('palace-mobile.glb',dir),file)
console.log(file.length,'bytes',count,'vertices',triangles.length/3,'triangles')
