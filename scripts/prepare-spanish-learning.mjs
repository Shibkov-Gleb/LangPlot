import fs from 'node:fs';
import assert from 'node:assert/strict';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const write=(p,v)=>{fs.mkdirSync(p.slice(0,p.lastIndexOf('/')),{recursive:true});fs.writeFileSync(p,JSON.stringify(v,null,2)+'\n');};
const catalog=read('content/courses/catalog.json');
for(const level of ['a1','a2','b1']){
 const old=catalog.find(c=>c.language==='es'&&c.level===level.toUpperCase());
 const source=read('.local/spanish-courses/'+level.toUpperCase()+'.json'),folder='content/editorial/es-'+level+'-v2/';
 const units=[];
 for(const section of old.sections)for(const row of section.lessons)for(const route of row.routes??[row]){
  const p=read('content/lessons/'+route.slug+'.json');
  const b=source.blocks.find(b=>b.number===row.number&&(route.route==='F'?!!b.suffix:!b.suffix));assert(b,route.slug);
  units.push({number:row.number,route:route.route??'D',slug:route.slug,section:section.title,p,b});
 }
 const groups=[],known={D:new Set(),F:new Set()},caps={a1:12,a2:14,b1:16};let group=[];
 function fresh(list,route){return [...new Set(list.flatMap(u=>(units.find(v=>v.number===u.number&&v.route===route)??u).p.learningObjectives.map(o=>o.id)))].filter(k=>!known[route].has(k));}
 function flush(){if(!group.length)return;groups.push(group.map(u=>u.number));for(const r of ['D','F'])fresh(group,r).forEach(k=>known[r].add(k));group=[];}
 const hasAlt=n=>units.some(u=>u.number===n&&u.route==='F');
 for(const u of units.filter(u=>u.route==='D')){
  const proposed=[...group,u];
  if(group.length&&(proposed.length>4||u.section!==group[0].section||hasAlt(u.number)!==hasAlt(group[0].number)||['D','F'].some(r=>{const f=fresh(proposed,r);return f.filter(k=>/\.v\d/.test(k)).length>caps[level]||f.filter(k=>/\.g\d/.test(k)).length>1;})||(level==='a1'&&u.number<=6)||(level==='b1'&&u.number>=173)))flush();
  group.push(u);if(level==='a1'&&u.number<=5||level==='b1'&&u.number>=173)flush();
 }flush();
 write(folder+'edition.json',{id:{a1:'golden-cargo-learning-2026',a2:'cabinet-reflections-learning-2026',b1:'last-treasury-learning-2026'}[level],version:'0.1.0',published:false});
 write(folder+'source.json',source);write(folder+'groups.json',groups);
 write(folder+'units.json',units.map(({p,b,...u})=>({...u,block:b,notes:p.lesson.notes,actors:p.characters,decisionFlag:p.lesson.decisionFlag,phoneVariants:p.lesson.phoneVariants,phoneMode:p.lesson.phoneMode,phoneHistory:p.lesson.phoneHistory})));
 console.log(level,groups.length,'lessons;',units.length,'source units');
}
