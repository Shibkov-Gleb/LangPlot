import fs from 'node:fs';
import assert from 'node:assert/strict';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const write=(p,v)=>{fs.mkdirSync(p.slice(0,p.lastIndexOf('/')),{recursive:true});fs.writeFileSync(p,JSON.stringify(v,null,2)+'\n');};
export const normalizeLexeme=s=>s.normalize('NFKC').toLowerCase().replace(/[’‘]/g,"'").replace(/\([^)]*\)|\[[^\]]*\]/g,'').replace(/^(?:a|an|the|to) /,'').replace(/[.!?]+$/,'').trim();
const names={a1:'long-route-intensive-2026',a2:'last-roll-call-intensive-2026',b1:'between-stops-intensive-2026'};
const lowerTitles=new Set();
const selected=process.argv.find(a=>a.startsWith('--level='))?.slice(8).split(',')??['a1','a2','b1'];
for(const level of ['a1','a2','b1']){
 if(!selected.includes(level)){for(const w of read('content/editorial/en-'+level+'-v3/vocabulary.json'))lowerTitles.add(normalizeLexeme(w.title));continue;}
 const dir='content/editorial/en-'+level+'-v3/',catalog=read('content/courses/en-'+level+'-legacy-catalog.json'),notes=new Map(),units=[],firstSource=new Map(),actors=new Map();
 for(const [sectionIndex,section]of catalog.sections.entries())for(const entry of section.lessons)for(const route of entry.routes??[{slug:entry.slug,route:'D'}]){
  const p=read('content/lessons/'+route.slug+'.json');
  if(level==='a2'&&entry.number===1){const aliases=new Map(p.lesson.notes.slice(0,14).map((n,i)=>[n.key,'v15.'+String(i+1).padStart(2,'0')]));for(const n of p.lesson.notes)n.key=aliases.get(n.key)??n.key;for(const s of p.scenes){for(const m of s.marks??[])m.note=aliases.get(m.note)??m.note;if(s.exercise)s.exercise.skill=aliases.get(s.exercise.skill)??s.exercise.skill;}}
  for(const n of p.lesson.notes){notes.set(n.key,n);if(n.kind==='word'&&!firstSource.has(n.key))firstSource.set(n.key,entry.number);}
  for(const a of p.characters)actors.set(a.id,a);
  units.push({number:entry.number,route:route.route??'D',slug:route.slug,section:section.title,sectionIndex,title:p.manifest.title,stage:p.scenes.find(s=>s.layout==='arrival')?.text??p.scenes[0].text,grammar:p.lesson.notes.filter(n=>n.kind==='grammar'),wordKeys:p.lesson.notes.filter(n=>n.kind==='word').map(n=>n.key)});
 }
 const groups=[];
 for(const [sectionIndex,section]of catalog.sections.entries()){
  const perSection={a1:10,a2:15,b1:8}[level],source=section.lessons.map(r=>r.number);
  for(let i=0;i<perSection;i++)groups.push({number:groups.length+1,section:section.title,sectionIndex,sources:source.slice(Math.floor(i*source.length/perSection),Math.floor((i+1)*source.length/perSection)),words:[],newVocabulary:[],reviewVocabulary:[]});
 }
 const words=[...notes.values()].filter(n=>n.kind==='word').map(n=>({...n,source:firstSource.get(n.key),novel:!lowerTitles.has(normalizeLexeme(n.title)),origin:'programme'}));
 if(level==='b1'&&fs.existsSync(dir+'supplement.json'))for(const n of read(dir+'supplement.json')){assert(!notes.has(n.key),'Duplicate supplement key');words.push({...n,kind:'word',novel:true,origin:'supplement',source:catalog.sections[n.sectionIndex].lessons[0].number});}
 // Assign every position once; move nearby material rather than inventing filler words.
 for(const w of words){const g=groups.find(g=>g.sources.includes(w.source));assert(g,'Unmapped word '+w.key);g.words.push(w.key);}
 const byKey=new Map(words.map(w=>[w.key,w]));
 for(const g of groups){while(g.words.filter(k=>byKey.get(k).novel).length<10){const donor=groups.filter(d=>d!==g&&d.words.filter(k=>byKey.get(k).novel).length>10).sort((a,b)=>(a.sectionIndex===g.sectionIndex?0:100)+(Math.abs(a.number-g.number))-(b.sectionIndex===g.sectionIndex?0:100)-Math.abs(b.number-g.number))[0];if(!donor)break;const candidates=donor.words.filter(k=>byKey.get(k).novel),key=donor.number<g.number?candidates.at(-1):candidates[0];donor.words.splice(donor.words.indexOf(key),1);g.words.push(key);}}
 // Distribute remaining dense clusters near the same story chapter.
 for(const g of groups)while(g.words.filter(k=>byKey.get(k).novel).length>14){const dest=groups.filter(d=>d.sectionIndex===g.sectionIndex&&d.words.filter(k=>byKey.get(k).novel).length<14).sort((a,b)=>a.words.length-b.words.length||Math.abs(a.number-g.number)-Math.abs(b.number-g.number))[0];if(!dest)break;const key=g.words.filter(k=>byKey.get(k).novel).at(-1);g.words.splice(g.words.indexOf(key),1);dest.words.push(key);}
 for(const g of groups){g.newVocabulary=g.words.filter(k=>byKey.get(k).novel);g.reviewVocabulary=g.words.filter(k=>!byKey.get(k).novel);}
 write(dir+'edition.json',{id:names[level],version:'0.1.0',published:false});write(dir+'units.json',units);write(dir+'groups.json',groups);write(dir+'vocabulary.json',words);write(dir+'actors.json',[...actors.values()]);
 for(const suffix of ['voices','study-guide']){const file='content/courses/en-'+level+'-v2-'+suffix+'.json';if(fs.existsSync(file)){const data=read(file);if(level==='b1'&&suffix==='voices'&&data.voices.rosa)data.voices.rosa={voice:'laomedeia',language:'en-US',direction:'Rose Keene, an experienced adult woman. Calm and precise, gentle practical questions. Natural General American English about 120 to 135 words per minute. Read exactly the supplied text; no added words.'};write('content/courses/en-'+level+'-v3-'+suffix+'.json',data);}}
 const deficits=groups.filter(g=>g.newVocabulary.length<10).map(g=>({lesson:g.number,new:g.newVocabulary.length}));
 write(dir+'preparation-audit.json',{lessons:groups.length,positions:words.length,novel:words.filter(w=>w.novel).length,deficits});
 console.log(level,groups.length,'lessons',words.length,'positions',words.filter(w=>w.novel).length,'novel',deficits.length,'under minimum');
 for(const w of words)lowerTitles.add(normalizeLexeme(w.title));
}
