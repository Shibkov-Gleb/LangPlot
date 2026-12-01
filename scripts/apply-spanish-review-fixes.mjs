import fs from 'node:fs';import {createHash} from 'node:crypto';
const read=p=>JSON.parse(fs.readFileSync(p)),write=(p,v)=>fs.writeFileSync(p,JSON.stringify(v,null,2)+'\n'),hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const re=s=>new RegExp('(?<![\\p{L}\\p{N}])'+s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?![\\p{L}\\p{N}])','iu');
let applied=0;const pending=[];
for(const level of ['a1','a2','b1']){const dir='content/editorial/es-'+level+'-v2/',us=read(dir+'units.json');if(!fs.existsSync(dir+'coherence'))continue;for(const file of fs.readdirSync(dir+'coherence')){
 const check=read(dir+'coherence/'+file),path=dir+'dialogue-drafts/'+file,d=read(path);let changed=false;
 for(const fix of check.rejected??[]){if(fix.resolved)continue;const b=d.units.find(b=>b.source===fix.source),u=us.find(u=>String(u.number)+(u.route==='F'?'b':'')===fix.source);if(!b||level==='a1'&&u.number<=7||fix.lines.some(l=>typeof l.text!=='string'||/[а-яё]/i.test(l.text)||!/[а-яё]/i.test(l.translation??'')||!u.actors.some(a=>a.id===l.speaker)&&l.speaker!=='nikita'))continue;
  const required=new Set(u.block.words.map(w=>'es.'+level+'.'+w.id.toLowerCase())),contexts=[],missing=[];
  for(const c of b.contexts){const w=u.notes.find(w=>w.key===c.key),raw=w?.title??c.surface;
   const options=[c.surface,raw,raw.replace(/ \(.*\)/,'').replace(/^(?:el|la|los|las|un|una) /,'')].flatMap(t=>t.split(' / ')).flatMap(t=>[t,t.replace(/[.!?]+$/,'')]).flatMap(t=>/o\/a$/.test(t)?[t.slice(0,-2),t.slice(0,-3)+'a',t.slice(0,-2)+'s',t.slice(0,-3)+'as']:[t]);let found;
   for(const s of options)for(const [line,l]of fix.lines.entries()){const m=re(s).exec(l.text);if(m){found={...c,line,surface:m[0]};break;}if(found)break;}
   if(found)contexts.push(found);else if(required.has(c.key))missing.push(c.key);
  }
  if(!missing.length){b.lines=fix.lines;b.contexts=contexts;fix.resolved=true;check.changes.push({source:b.source,reason:fix.reason,restoredContext:true});changed=true;applied++;}
  else pending.push({level,file,source:fix.source,reason:fix.reason,missing});
 }
 if(changed){write(path,d);check.hash=hash(d);write(dir+'coherence/'+file,check);write(dir+'finalized/'+file,{hash:hash(d),checkedAt:new Date().toISOString()});}
}}
write('.local/spanish-learning-2026/pending-editorial-fixes.json',pending);console.log('Applied',applied,'pending',pending.length);console.log(JSON.stringify(pending.slice(0,12),null,2));
