import{readFileSync,writeFileSync,existsSync}from'node:fs';
import assert from'node:assert/strict';
const read=p=>JSON.parse(readFileSync(p,'utf8'));
const reports=[];
for(const level of ['a2','b1']){
const prefix='de-'+level+'-v2',root='content/editorial/'+prefix+'/',path='content/courses/'+prefix+'-catalog.json';if(!existsSync(path))continue;
const source=read(root+'source.json'),catalog=read(path),groups=read(root+'groups.json'),banks=read('content/courses/'+prefix+'-review.json');
const allLessons=catalog.sections.flatMap(s=>s.lessons);
for(const route of ['D','F']){
 const vocabulary=new Set(),active=new Set(),grammar=new Set(),exercises=new Set(),missingClips=[],missingAssets=new Set(),times=[];let spokenWords=0;
 const flags={'story.route-f':route==='F'};
 for(const entry of allLessons){const slug=entry.routes?.find(r=>r.route===route)?.slug??entry.slug,p=read('content/lessons/'+slug+'.json'),num=entry.number;
  for(const n of p.lesson.notes)(n.kind==='word'?vocabulary:grammar).add(n.key);
  for(const s of p.scenes){if(s.exercise)exercises.add(s.exercise.skill);if(s.layout==='line'&&!s.voiceId)missingClips.push(slug+'/'+s.id);}
  for(const n of groups[num-1].sources){const b=source.blocks.find(b=>b.number===n&&!!b.alternate===(!!entry.routes&&route==='F')&&!b.conditional);for(const w of b.words)if(w.mode==='А')active.add('de.'+level+'.'+w.id.toLowerCase());}
  for(const r of p.resources)if(!existsSync('apps/web/public/'+r.path))missingAssets.add(r.path);
  // A reproducible conservative read-through, including both player decision time and phone.
  let scene=p.scenes.find(s=>s.id===p.entrySceneId),steps=0,de=0,ru=0,tasks=0,choices=0;
  while(scene&&!scene.terminal){assert(++steps<1000,slug+' cycle');const words=scene.text.split(/\s+/).filter(Boolean).length;if(scene.layout==='line'||scene.layout==='reading'){if(/[а-яё]/i.test(scene.text))ru+=words;else de+=words;}if(scene.exercise)tasks++;if(scene.layout==='choice')choices++;
   const candidates=scene.choices.filter(c=>!c.condition||(flags[c.condition.flag]??false)===c.condition.equals);
   const choice=scene.exercise?candidates.find(c=>c.id===scene.exercise.correct):candidates[0];assert(choice,slug+'/'+scene.id);Object.assign(flags,choice.setFlags);scene=p.scenes.find(s=>s.id===choice.target);
  }
  spokenWords+=de;times.push({slug,steps,germanWords:de,russianWords:ru,tasks,choices,estimatedMinutes:Number((de/(level==='a2'?95:110)+ru/150+tasks*8/60+choices*15/60+1.5).toFixed(1))});
 }
 const expected=level==='a2'?{words:1098,active:748,skills:1162}:{words:1160,active:775,skills:1224};
 const problems=[];
 if(vocabulary.size!==expected.words)problems.push('vocabulary '+vocabulary.size);
 if(active.size!==expected.active)problems.push('active '+active.size);
 if(grammar.size!==64)problems.push('grammar '+grammar.size);
 const missingPractice=[...active].filter(k=>!exercises.has(k));if(missingPractice.length)problems.push('active practice missing '+missingPractice.length);
 if(banks[route].length!==expected.skills)problems.push('review bank '+banks[route].length);
 reports.push({level,route,lessons:allLessons.length,vocabulary:vocabulary.size,active:active.size,grammar:grammar.size,exerciseSkills:exercises.size,reviewSkills:banks[route].length,missingPractice,missingClips,missingAssets:[...missingAssets],problems,times});
}
}
writeFileSync('.local/german-rework-2026/content-audit.json',JSON.stringify(reports,null,2)+'\n');
console.log(JSON.stringify(reports.map(({times,missingClips,missingAssets,...r})=>({...r,missingClips:missingClips.length,missingAssets:missingAssets.length,durationRange:[Math.min(...times.map(t=>t.estimatedMinutes)),Math.max(...times.map(t=>t.estimatedMinutes))],short:times.filter(t=>t.estimatedMinutes<9).map(t=>t.slug),long:times.filter(t=>t.estimatedMinutes>16).map(t=>t.slug)}))));
process.exitCode=reports.some(r=>r.problems.length)?1:0;
