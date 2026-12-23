// resumable: writes wav/<who>/<slug>.wav and pieces.json
import fs from 'fs';import {KokoroTTS} from 'kokoro-js';import {pathToFileURL} from 'url';
const {LINES,PLACES,NAMES}=await import(pathToFileURL(process.argv[2]+'/tools/lines.mjs'));
const V={ray:'am_michael',dani:'af_heart'},jobs=new Map();
const add=(who,text,kind,spoken,speed)=>{const k=who+'|'+text;if(!jobs.has(k))jobs.set(k,{who,text,kind,spoken:spoken||text,speed,file:`wav/${who}/${kind}_${text.toLowerCase().replace(/[^a-z0-9]+/g,'-').slice(0,60)}.wav`})};
const calm=/^(hello|meet|fav|last|chat|fin)/;
for(const[k,l]of Object.entries(LINES))for(const[who,t]of l){const sp=who==='ray'?(calm.test(k)?1.06:1.16):1.06;for(const p of t.split(/\{(?:me|n|p)\}/).map(s=>s.trim()))if(/[a-z]/i.test(p))add(who,p,'l',p.replace(/^[^a-zA-Z]+/,''),sp)
 if(/\{p\}/.test(t))for(const q of PLACES.slice(2))add(who,q,'p',q+'.',1.1)}
for(const who of['ray','dani']){add(who,'number seven','n','Number seven!',1.1);add(who,'the challenger','n','The challenger!',1.1)}
for(const n of NAMES)for(const who of['ray','dani'])add(who,n,'n',n+'!',1.05);
const L=[...jobs.values()];fs.writeFileSync('pieces.json',JSON.stringify(L));for(const w of['ray','dani'])fs.mkdirSync('wav/'+w,{recursive:true});
const todo=L.filter(j=>!fs.existsSync(j.file));console.log(L.length,'pieces,',todo.length,'to do');
const tts=await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX',{dtype:'q8',device:'cpu'});const t0=Date.now();let i=0;
for(const j of todo){const a=await tts.generate(j.spoken,{voice:V[j.who],speed:j.speed});await a.save(j.file+'.tmp');fs.renameSync(j.file+'.tmp',j.file);if(++i%25===0)console.log(i,'/',todo.length,((Date.now()-t0)/1000).toFixed(0)+'s')}
console.log('ALL DONE',((Date.now()-t0)/1000).toFixed(0)+'s');
