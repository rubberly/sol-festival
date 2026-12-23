// node get.mjs <destDir> <regex> : download matching Rocketbox files, 8 at a time
import fs from 'fs';import path from 'path';
const [,,dest,re]=process.argv,R=new RegExp(re);const h={'User-Agent':'curl'};
let t;if(fs.existsSync(dest+'/../tree.json'))t=JSON.parse(fs.readFileSync(dest+'/../tree.json'));else{t=(await(await fetch('https://api.github.com/repos/microsoft/Microsoft-Rocketbox/git/trees/master?recursive=1',{headers:h})).json()).tree;fs.writeFileSync(dest+'/../tree.json',JSON.stringify(t))}
const L=t.filter(x=>x.type==='blob'&&R.test(x.path));let i=0,b=0;
await Promise.all([...Array(8)].map(async()=>{while(i<L.length){const f=L[i++],o=path.join(dest,path.basename(f.path));if(fs.existsSync(o)&&fs.statSync(o).size===f.size)continue;
 let r=await fetch('https://media.githubusercontent.com/media/microsoft/Microsoft-Rocketbox/master/'+f.path);if(!r.ok)r=await fetch('https://raw.githubusercontent.com/microsoft/Microsoft-Rocketbox/master/'+f.path);
 if(!r.ok){console.log('fail',r.status,f.path);continue}const d=Buffer.from(await r.arrayBuffer());fs.writeFileSync(o,d);b+=d.length}}));console.log(L.length,'files',(b/1e6).toFixed(1),'MB')
