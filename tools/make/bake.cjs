// Combine each head with a race-suit body, drop face bones, write people.bin
const fs=require('fs'),T=require(__dirname+'/../t3/package/build/three.js');
const CT={5121:Uint8Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array},NC={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16};
function load(n){const b=fs.readFileSync(__dirname+'/../rb/glb/'+n+'.glb'),l=b.readUInt32LE(12),j=JSON.parse(b.slice(20,20+l)),bin=b.slice(28+l);
 const acc=i=>{const a=j.accessors[i],v=j.bufferViews[a.bufferView],C=CT[a.componentType],n=a.count*NC[a.type],o=(v.byteOffset||0)+(a.byteOffset||0);if(v.byteStride&&v.byteStride!==NC[a.type]*C.BYTES_PER_ELEMENT)throw'stride';return new C(bin.buffer.slice(bin.byteOffset+o,bin.byteOffset+o+n*C.BYTES_PER_ELEMENT))};
 const par=[];j.nodes.forEach((q,i)=>(q.children||[]).forEach(c=>par[c]=i));
 const loc=j.nodes.map(q=>new T.Matrix4().compose(new T.Vector3(...(q.translation||[0,0,0])),new T.Quaternion(...(q.rotation||[0,0,0,1])),new T.Vector3(...(q.scale||[1,1,1]))));
 const W=[];const wm=i=>W[i]||(W[i]=par[i]===undefined?loc[i].clone():wm(par[i]).clone().multiply(loc[i]));j.nodes.forEach((_,i)=>wm(i));
 const sk=j.skins[0],ibm=acc(sk.inverseBindMatrices),names=sk.joints.map(i=>j.nodes[i].name);
 const pm=names.map((_,k)=>new T.Matrix4().multiplyMatrices(W[sk.joints[k]],new T.Matrix4().fromArray(ibm,k*16)));
 const parts={};for(const p of j.meshes[0].primitives){const A=p.attributes,P=acc(A.POSITION),N=acc(A.NORMAL),U=acc(A.TEXCOORD_0),J=acc(A.JOINTS_0),w0=acc(A.WEIGHTS_0),I=acc(p.indices),n=P.length/3;const wn=w0 instanceof Float32Array?1:w0 instanceof Uint8Array?255:65535;
  const oP=new Float32Array(n*3),oN=new Float32Array(n*3),v=new T.Vector3(),q=new T.Vector3(),s=new T.Vector3();
  for(let i=0;i<n;i++){v.set(0,0,0);s.set(0,0,0);let t=0;for(let k=0;k<4;k++){const w=w0[i*4+k]/wn;if(!w)continue;t+=w;q.fromArray(P,i*3).applyMatrix4(pm[J[i*4+k]]);v.addScaledVector(q,w);q.fromArray(N,i*3).transformDirection(pm[J[i*4+k]]);s.addScaledVector(q,w)}v.multiplyScalar(1/t).toArray(oP,i*3);s.normalize().toArray(oN,i*3)}
  parts[j.materials[p.material].name.replace(/^.*_/,'')]={P:oP,N:oN,U,J,w:Float32Array.from(w0,x=>x/wn),I}}
 const world={};names.forEach((nm,k)=>world[nm]=W[sk.joints[k]]);
 const parent={};sk.joints.forEach((i,k)=>{let p=par[i];parent[names[k]]=p!==undefined?j.nodes[p].name:null});return{names,world,parent,parts,pos:nm=>new T.Vector3().setFromMatrixPosition(world[nm])}}
const FACE=/Eye|Jaw|Lip|Tongue|Mouth|Masseter|Caninus|Cheek|brow|MNose/i;
const HEADS=[['marisol','Female_Adult_11','f'],['ana','Medical_Female_03','f'],['diego','Medical_Male_02','m'],['kenji','Male_Adult_10','m'],['james','Male_Adult_12','m'],['cole','Male_Adult_08','m']];
const chunks=[];let off=0;const put=a=>{const b=Buffer.from(a.buffer,a.byteOffset,a.byteLength),r=[off,a.length];chunks.push(b);off+=b.length;const pad=(4-off%4)%4;if(pad){chunks.push(Buffer.alloc(pad));off+=pad}return r};
const src={},get=n=>src[n]||(src[n]=load(n)),out={bodies:{},heads:{}};
function pack(p,names,ren){const n=p.P.length/3,ji=new Uint8Array(n*4),jw=new Uint8Array(n*4);for(let i=0;i<n;i++){const m=new Map();for(let k=0;k<4;k++){const w=p.w[i*4+k];if(w)m.set(ren(p.J[i*4+k]),(m.get(ren(p.J[i*4+k]))||0)+w)}const e=[...m].sort((a,b)=>b[1]-a[1]);const s=e.reduce((a,x)=>a+x[1],0);let left=255;e.forEach(([j,w],k)=>{const v=k===e.length-1?left:Math.min(left,Math.round(w/s*255));left-=v;ji[i*4+k]=j;jw[i*4+k]=v})}
 const nn=new Int8Array(n*4);for(let i=0;i<n;i++)for(let k=0;k<3;k++)nn[i*4+k]=Math.round(p.N[i*3+k]*127);
 return{p:put(p.P),n:put(nn),u:put(Float32Array.from(p.U)),j:put(ji),w:put(jw),i:put(Uint16Array.from(p.I))}}
for(const[s,n]of[['f','Medical_Female_03'],['m','Medical_Male_02']]){const a=get(n),names=[];const pend=a.names.filter(x=>!FACE.test(x)&&!/Footsteps/.test(x));while(pend.length){const i=pend.findIndex(x=>names.includes(a.parent[x])||!a.names.includes(a.parent[x]));names.push(pend.splice(i,1)[0])}a.keep=names;
 out.bodies[s]={bones:names.map(x=>({name:x.replace('Bip01 ',''),parent:names.indexOf(a.parent[x]),m:a.world[x].toArray().map(v=>+v.toFixed(6))})),body:pack(a.parts.body,names,k=>{const x=a.names[k];return names.indexOf(FACE.test(x)?'Bip01 Head':x)})};
 console.log(n,names.length,'bones; hip',a.pos('Bip01 Pelvis').toArray().map(v=>v.toFixed(3)),'head',a.pos('Bip01 Head').y.toFixed(3),'toe-foot z',(a.pos('Bip01 L Toe0').z-a.pos('Bip01 L Foot').z).toFixed(3),'Lhand x',a.pos('Bip01 L Hand').x.toFixed(3),'thigh/calf/foot y',['Thigh','Calf','Foot'].map(q=>a.pos('Bip01 L '+q).y.toFixed(3)),'arm',a.pos('Bip01 L UpperArm').distanceTo(a.pos('Bip01 L Forearm')).toFixed(3),a.pos('Bip01 L Forearm').distanceTo(a.pos('Bip01 L Hand')).toFixed(3),'shoulder',a.pos('Bip01 L UpperArm').toArray().map(v=>v.toFixed(3)))}
for(const[id,n,s]of HEADS){const a=get(n),b=get(s==='f'?'Medical_Female_03':'Medical_Male_02'),d=b.pos('Bip01 Head').sub(a.pos('Bip01 Head')),h={sex:s};
 for(const k of['head','opacity']){const p=a.parts[k];if(!p)continue;for(let i=0;i<p.P.length;i+=3){p.P[i]+=d.x;p.P[i+1]+=d.y;p.P[i+2]+=d.z}h[k]=pack(p,b.keep,q=>{const x=a.names[q];let y=FACE.test(x)?'Bip01 Head':x,i=b.keep.indexOf(y);return i<0?b.keep.indexOf('Bip01 Head'):i})}
 let top=0,P=a.parts.head.P;const hy=b.pos('Bip01 Head').y;let mz=[9,-9],mx=[9,-9];for(let i=0;i<P.length;i+=3)if(P[i+1]>hy){top=Math.max(top,P[i+1]);mz=[Math.min(mz[0],P[i+2]),Math.max(mz[1],P[i+2])];mx=[Math.min(mx[0],P[i]),Math.max(mx[1],P[i])]}
 console.log(id,'shift',d.toArray().map(v=>v.toFixed(3)),'parts',Object.keys(a.parts),'top',top.toFixed(3),'z',mz.map(v=>v.toFixed(3)),'x',mx.map(v=>v.toFixed(3)));out.heads[id]=h}
const H=Buffer.from(JSON.stringify(out)),hp=Buffer.concat([H,Buffer.alloc((4-H.length%4)%4,32)]),L=Buffer.alloc(4);L.writeUInt32LE(hp.length);fs.writeFileSync(__dirname+'/../out/people.bin',Buffer.concat([L,hp,...chunks]));console.log('people.bin',fs.statSync(__dirname+'/../out/people.bin').size);
