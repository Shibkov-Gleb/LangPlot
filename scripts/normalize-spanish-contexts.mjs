import fs from 'node:fs';
import {createHash} from 'node:crypto';
const read=p=>JSON.parse(fs.readFileSync(p)),write=(p,v)=>fs.writeFileSync(p,JSON.stringify(v,null,2)+'\n'),hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const pattern=s=>new RegExp('(?<![\\p{L}\\p{N}])'+s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?![\\p{L}\\p{N}])','iu');
const issues=[];
for(const level of ['a1','a2','b1']){const dir='content/editorial/es-'+level+'-v2/',us=read(dir+'units.json');for(const file of fs.readdirSync(dir+'finalized')){
 const path=dir+'dialogue-drafts/'+file,d=read(path),before=hash(d);let changed=false;
 for(const b of d.units){const u=us.find(u=>String(u.number)+(u.route==='F'?'b':'')===b.source);
  for(const c of b.contexts){if(pattern(c.surface).test(b.lines[c.line]?.text??''))continue;
   const word=u.notes.find(n=>n.key===c.key),titles=[c.surface,word?.title,word?.title?.replace(/ \(.*\)/,'').replace(/^(?:el|la|los|las) /,'')].filter(Boolean).flatMap(s=>s.split(' / '));let found;
   for(const title of titles){for(const [line,l] of b.lines.entries()){const m=pattern(title).exec(l.text);if(m){found={line,surface:m[0]};break;}}if(found)break;}
   if(found){Object.assign(c,found);changed=true;}else issues.push({level,file,source:b.source,key:c.key,surface:c.surface,title:word?.title});
  }
 }
 if(changed&&hash(read(path))===before){write(path,d);write(dir+'finalized/'+file,{hash:hash(d),checkedAt:new Date().toISOString()});const check=dir+'coherence/'+file;if(fs.existsSync(check)){const x=read(check);if(x.hash===before)write(check,{...x,hash:hash(d)});}}
}}
write('.local/spanish-learning-2026/context-issues.json',issues);console.log(JSON.stringify(issues,null,2));
