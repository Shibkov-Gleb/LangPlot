import fs from 'node:fs';import{createHash,randomUUID}from'node:crypto';
import{noteLanguage}from'./assessment-inflections.mjs';
export const root='.local/final-assessments-20261125/';
export const editorial='content/editorial/final-assessments-20261125/';
export const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
export const write=(p,x)=>{fs.mkdirSync(p.slice(0,p.lastIndexOf('/')),{recursive:true});const temp=p+'.tmp-'+process.pid+'-'+randomUUID();try{fs.writeFileSync(temp,JSON.stringify(x,null,2)+'\n');fs.renameSync(temp,p);}finally{if(fs.existsSync(temp))fs.unlinkSync(temp);}};
export const hash=x=>createHash('sha256').update(typeof x==='string'?x:JSON.stringify(x)).digest('hex');
export const tokens=text=>[...new Set((text.normalize('NFC').replace(/[’‘]/g,"'").match(/[A-Za-zÀ-ÖØ-öø-ÿ]+(?:'[A-Za-zÀ-ÖØ-öø-ÿ]+)*(?:-[A-Za-zÀ-ÖØ-öø-ÿ]+)*/g)??[]).map(t=>t.toLocaleLowerCase()))];
export const normal=s=>s.normalize('NFC').replace(/[’‘]/g,"'").toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
export const target=s=>s.exercise?.mode==='recall'&&!s.exercise.review;
export function intersection(sets){if(!sets.length)return new Set();return new Set([...sets[0]].filter(x=>sets.every(s=>s.has(x))));}
/** Language visible on every path. Supported tasks count as an explicit model. */
export function mustLanguage(p,prior=new Set()){
 const nodes=new Map(p.scenes.map(s=>[s.id,s])),reachable=new Set(),parents=new Map();
 function visit(id){if(reachable.has(id))return;reachable.add(id);const s=nodes.get(id);if(!s)return;for(const c of s.choices.filter(c=>!s.exercise||c.id===s.exercise.correct)){if(c.target===id)continue;const v=parents.get(c.target)??new Set();v.add(id);parents.set(c.target,v);visit(c.target);}}
 visit(p.entrySceneId);
 const notes=new Map(p.lesson.notes.map(n=>[n.key,n]));
 const additions=new Map(p.scenes.map(s=>{const values=['line','reading'].includes(s.layout)?tokens(s.text):s.exercise?.mode==='supported'?tokens(s.support?.model??''):[];
  if(['line','reading'].includes(s.layout))for(const key of s.introduces??[]){const n=notes.get(key);if(n){if(n.kind==='word')values.push(...tokens(n.title.replace(/\([^)]*\)/g,'')));values.push(...noteLanguage(n,p.manifest.language));}}
  return[s.id,new Set(values)];}));
 const universe=new Set([...prior,...[...additions.values()].flatMap(s=>[...s])]);
 const before=new Map([...reachable].map(id=>[id,new Set(id===p.entrySceneId?prior:universe)])),after=new Map([...reachable].map(id=>[id,new Set(universe)]));
 let changed=true;while(changed){changed=false;for(const id of reachable){const incoming=id===p.entrySceneId?new Set(prior):intersection([...(parents.get(id)??[])].map(x=>after.get(x)));const next=new Set([...incoming,...(additions.get(id)??[])]);if(next.size!==after.get(id).size||[...next].some(x=>!after.get(id).has(x)))changed=true;before.set(id,incoming);after.set(id,next);}}
 return{before,after,end:before.get(p.lesson.gate)??before.get(p.lesson.phone)??new Set(prior)};
}
export function packageRows(){return read('content/courses/editions.json').filter(e=>e.active&&['en','es'].includes(e.language)).flatMap(e=>read('content/courses/'+e.prefix+'-catalog.json').sections.flatMap(section=>section.lessons.flatMap(l=>(l.routes??[{route:'D',slug:l.slug}]).map(r=>({...e,number:l.number,slug:r.slug,route:r.route,shared:!l.routes})))));}
