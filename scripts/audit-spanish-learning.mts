import fs from 'node:fs';
import assert from 'node:assert/strict';
import {ContentPackage,validatePackage,validateLearningSequence,StudyGuide,LanguageSupport,StoryAtlas} from '../packages/shared/src/index.ts';
const read=(p:string)=>JSON.parse(fs.readFileSync(p,'utf8'));
const levels=process.argv.find(a=>a.startsWith('--level='))?.slice(8).split(',')??['a1','a2','b1'];
const errors:{slug:string;errors:unknown}[]=[],counts:unknown[]=[];
for(const level of levels){
 const prefix='es-'+level+'-v2',catalog=read('content/courses/'+prefix+'-catalog.json'),support=LanguageSupport.parse(read('content/courses/'+prefix+'-language-support.json'));
 StudyGuide.parse(read('content/courses/'+prefix+'-study-guide.json'));StoryAtlas.parse(read('content/courses/'+prefix+'-story.json'));
 let packages=0,lines=0,exercises=0;
 for(const row of catalog.sections.flatMap((s:any)=>s.lessons))for(const route of row.routes??[row]){
  const slug=route.slug,raw=read('content/lessons/'+slug+'.json'),report=validatePackage(raw),err=[...report.errors];packages++;
  const parsed=ContentPackage.safeParse(raw);if(!parsed.success){errors.push({slug,errors:parsed.error.issues});continue;}const p=parsed.data;
  if(p.schemaVersion!==7)throw Error('Expected V7');err.push(...validateLearningSequence(p));
  const translations=new Map(support.lines.filter(l=>l.packageId===p.manifest.id).map(l=>[l.sceneId,l]));
  for(const s of p.scenes){
   if(/^u\d+-(word-\d+|word-task-\d+)$/.test(s.id))err.push('Detached word card '+s.id);
   if(s.layout==='line'||s.layout==='reading'&&!/[а-яА-ЯёЁ]/.test(s.text)){
    lines++;const tr=translations.get(s.id);if(!tr||tr.source!==s.text)err.push('Missing exact translation '+s.id);
   }
   if(s.exercise){exercises++;for(const c of s.choices)if(Object.keys(c.setFlags).length)err.push('Language answer changes story '+s.id);}
   for(const m of s.marks)if(!s.text.includes(m.text))err.push('Mark absent '+s.id+'/'+m.note);
  }
  for(const r of p.resources)if(!fs.existsSync('apps/web/public/'+r.path))err.push('Missing asset '+r.path);
  if(p.lesson.phoneMode!=='history'&&!p.lesson.phoneFlow)err.push('Missing deterministic phone');
  if(err.length)errors.push({slug,errors:err});
 }
 counts.push({level,lessons:catalog.sections.flatMap((s:any)=>s.lessons).length,packages,lines,exercises});
}
fs.mkdirSync('.local/spanish-learning-2026',{recursive:true});fs.writeFileSync('.local/spanish-learning-2026/package-audit.json',JSON.stringify({counts,errors},null,2)+'\n');
console.log(JSON.stringify({counts,errors:errors.slice(0,8),invalid:errors.length},null,2));assert.equal(errors.length,0,'Spanish package audit');
