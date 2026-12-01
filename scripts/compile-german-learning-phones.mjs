/** Local editorial text only. No network or external generation. */
import fs from 'node:fs';
import assert from 'node:assert/strict';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const translations=read('content/editorial/german-v3-choice-translations.json');
const opening=read('content/editorial/german-v3-opening.json');
const report=[];
for(const lev of ['a1','a2','b1']){
 const sourceText=read('content/editorial/de-'+lev+'-v2/source.json'),sourceMap=read('content/editorial/de-'+lev+'-v2/source-map.json');
 const root='content/editorial/de-'+lev+'-v3/',curriculum=read(root+'curriculum.json'),rows=new Map(),output={};
 for(const line of fs.readFileSync('content/editorial/german-v3-phones-'+lev+'.txt','utf8').split(/\r?\n/)){
  if(!line||line.startsWith('#'))continue;const[source,text,translation,context]=line.split('|');assert(source&&translation&&context,line);rows.set(source,{text,translation,context});
 }
 for(const lesson of curriculum){
  const p=read('content/lessons/'+lesson.slug+'.json'),source=lesson.sources.at(-1),alternate=lesson.slug.endsWith('b');
  const custom=lev==='a1'&&lesson.number<=5?opening[source]?.phone:undefined;
  const row=rows.get(String(source)+(alternate?'b':''))??rows.get(String(source));assert(custom||row,'Missing authored phone '+lesson.slug+'/'+source);
  const sourceRow=sourceMap.find(r=>r.source===source&&!!r.alternate===alternate),original=read('content/lessons/'+sourceRow.slug+'.json'),block=sourceText.blocks.find(b=>b.number===source&&!!b.alternate===alternate&&!b.conditional);
  let contact=original.characters.find(c=>c.name===block?.contact)?.id??original.lesson.contact;if(lev==='a1'&&source<16&&contact==='mara')contact='lena';if(lev==='a2'&&['player','michail','conrad','older-michail'].includes(contact))contact=source<3?'artjom':'lena';
  if(lev==='b1'&&source>=149)contact='lena';
  const choices={};for(const s of p.scenes.filter(s=>s.layout==='choice'))for(const c of s.choices){assert(translations[c.label],c.label);choices[s.id+'/'+c.id]=translations[c.label];}
  const text=custom?.opening??row.text;
  // Dated records are independent of these live-only support fields.
  const isHistorical=p.lesson.phoneMode==='history';
  output[lesson.slug]={contact,openings:isHistorical?p.lesson.openings:[text,text],translations:[custom?.translation??row.translation,custom?.translation??row.translation],context:custom?.context??row.context,
    replies:custom?custom.replies.map(([text,translation])=>({text,translation})):[],
    patterns:custom?.patterns??p.lesson.notes.filter(n=>n.kind==='grammar').flatMap(n=>n.example?[n.example]:[]),choices,editorialReviewed:true};
  report.push({slug:lesson.slug,source,contact,text,historical:isHistorical,grammar:lesson.newGrammar});
 }
 fs.writeFileSync(root+'phones.json',JSON.stringify(output,null,2)+'\n');
}
fs.writeFileSync('.local/german-methodology-2026/phone-editorial-review.json',JSON.stringify(report,null,2)+'\n');
console.log('Locally authored phones '+report.length);
