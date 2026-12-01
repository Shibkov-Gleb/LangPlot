import fs from 'node:fs';
import assert from 'node:assert/strict';
import {validatePackage} from '../packages/shared/src/content.js';
import {findSurface} from './english-intensive-language.mjs';
const read=(p:string)=>JSON.parse(fs.readFileSync(p,'utf8'));
const levels=process.argv.find(a=>a.startsWith('--level='))?.slice(8).split(',')??['a1','a2','b1'];
const failures:any[]=[],summary:any[]=[];
for(const level of levels){
 const prefix='en-'+level+'-v3',dir='content/editorial/'+prefix+'/',catalog=read('content/courses/'+prefix+'-catalog.json'),curriculum=read(dir+'curriculum.json'),words=new Map(read(dir+'vocabulary.json').map((w:any)=>[w.key,w])),support=new Map(read('content/courses/'+prefix+'-language-support.json').lines.map((l:any)=>[l.packageId+'\0'+l.sceneId,l]));let lines=0,missingVoices=0;
 for(const c of curriculum){try{
  const p=read('content/lessons/'+c.slug+'.json'),report=validatePackage(p);assert.deepEqual(report.errors,[],c.slug+' schema');assert(c.newVocabulary.length>=10,'Fewer than ten new active units');
  assert(p.manifest.title.length<=120,'Long title');
  const writes=new Set(p.scenes.flatMap((s:any)=>s.choices.flatMap((c:any)=>Object.keys(c.setFlags??{}))));for(const s of p.scenes)for(const c of s.choices)if(c.condition){const key=c.condition.flag.replace(/^known\./,'');assert(writes.has(c.condition.flag)||writes.has(key)||key in p.lesson.initialFlags||p.lesson.carryFlags.includes(key),'Missing carried story flag '+c.condition.flag);}
  for(const r of p.resources)assert(fs.existsSync('apps/web/public/'+r.path),'Missing local asset '+r.path);
  for(const s of p.scenes.filter((s:any)=>s.layout==='choice'))for(const choice of s.choices)if(/[A-Za-z]/.test(choice.label))assert(/[а-яё]/i.test(choice.translation??''),'Missing story-choice translation '+s.id+'/'+choice.id);
  for(const s of p.scenes){assert(!/(?:^|-)(?:words|your-answer|answer-sample)$/.test(s.id),'Standalone vocabulary card '+s.id);if(s.layout==='line'){lines++;if(!s.voiceId)missingVoices++;const tr=support.get(p.manifest.id+'\0'+s.id)as any;assert.equal(tr?.source,s.text,'Missing exact whole-line translation '+s.id);assert(/[а-яё]/i.test(tr.translation),'No Russian translation '+s.id);assert(!/[а-яё]/i.test(s.text),'Cyrillic in spoken English '+s.id);}if(s.exercise)assert.deepEqual(Object.keys(s.choices.flatMap((x:any)=>Object.keys(x.setFlags))),[],'Learning error affects story');}
  for(const key of c.newVocabulary){const w=words.get(key)as any,contexts=p.scenes.filter((s:any)=>s.introduces.includes(key)&&s.layout==='line');assert(contexts.length,'No spoken introduction '+key);for(const s of contexts)assert(findSurface(s.text,w.title),'Wrong word bound to '+key);assert(p.scenes.some((s:any)=>s.exercise?.skill===key&&s.exercise.mode==='recall'),'No active recall '+key);}
  for(const g of p.lesson.grammarGuides){assert(g.sections.length>=3,'Short grammar article '+g.key);assert(p.scenes.some((s:any)=>s.layout==='line'&&s.marks.some((m:any)=>m.note===g.key)),'Grammar has no real dialogue example '+g.key);const n=p.lesson.notes.find((n:any)=>n.key===g.key);assert(n?.example&&p.scenes.some((s:any)=>s.layout==='line'&&s.text.startsWith(n.example)),'Stale grammar example '+g.key);}
  assert(p.lesson.phoneFlow?.nodes?.length,'No prepared phone flow');
 }catch(error){failures.push({slug:c.slug,error:String(error)});}}
 summary.push({level,lessons:catalog.sections.flatMap((s:any)=>s.lessons).length,packages:curriculum.length,minimumNew:Math.min(...curriculum.map((c:any)=>c.newVocabulary.length)),lines,missingVoices});
}
fs.mkdirSync('.local/english-intensive-2026',{recursive:true});fs.writeFileSync('.local/english-intensive-2026/content-audit.json',JSON.stringify({summary,failures},null,2)+'\n');console.log(JSON.stringify({summary,failures:failures.slice(0,8),failureCount:failures.length},null,2));if(failures.length)process.exitCode=1;
