import fs from'node:fs';import assert from'node:assert/strict';import{createRequire}from'node:module';
import{PlayablePackage,validatePackage,initialLessonState,lessonView,lessonTransition}from'../packages/shared/src/index.ts';
const require=createRequire(import.meta.url);
const{root,editorial,read,write,hash,target}=await import('./assessment-data.mjs');
const{issuesFor}=await import('./generate-final-assessments.mjs');
const{needsMetadataAudit}=await import('./final-assessment-metadata-audit.mjs');
const{preservedAssessmentHash,applyQuestions}=await import('./final-assessment-overlay.mjs');
const preview=process.argv.includes('--preview'),publish=process.argv.includes('--publish'),only=process.argv.find(a=>a.startsWith('--slug='))?.slice(7),subset=process.argv.find(a=>a.startsWith('--slugs='))?.slice(8).split(','),rows=read(root+'index.json').filter((r:any)=>(!only||r.slug===only)&&(!subset||subset.includes(r.slug))),problems:any[]=[],built:any[]=[];
for(const row of rows){
 const input=read(root+'inputs/'+row.slug+'.json'),file=editorial+'drafts/'+row.slug+'.json';if(!fs.existsSync(file)){problems.push({slug:row.slug,error:'No draft'});continue;}
 const draft=read(file);if(draft.hash!==row.hash){problems.push({slug:row.slug,error:'Stale draft'});continue;}
 const byId=new Map(draft.questions.map((q:any)=>[q.id,q])),local:any[]=[];
 for(const source of input.questions){const q:any=byId.get(source.id);for(const error of issuesFor(q,source,input))local.push({id:source.id,error});if(q&&draft.questionIssues?.[q.id]?.hash===hash(q))local.push({id:source.id,error:'Unresolved editorial issue'});if(q&&draft.reviewed?.[q.id]!==hash(q))local.push({id:source.id,error:'Needs independent examiner approval'});if(q&&(draft.translationReviewVersion!==2||draft.translationReviewed?.[q.id]!==hash(q)))local.push({id:source.id,error:'Needs translation/context/hint review'});}
 for(const q of draft.questions)if(needsMetadataAudit(q,draft))local.push({id:q.id,error:'Needs independent pre-answer context audit'});
 if(local.length){problems.push({slug:row.slug,issues:local});continue;}
 const baseline=read(root+'baseline/'+row.slug+'.json'),overlay={preservedHash:preservedAssessmentHash(baseline),baselineVersion:baseline.manifest.version,questions:input.questions.map((q:any)=>byId.get(q.id))},p=applyQuestions(structuredClone(baseline),row.slug,overlay);
 const report=validatePackage(p);if(report.errors.length){problems.push({slug:row.slug,issues:report.errors});continue;}
 const parsed=PlayablePackage.parse(p),legacy=PlayablePackage.parse(baseline);
 for(const s of p.scenes.filter(target)){
  const start={...initialLessonState(parsed),sceneId:s.id,visited:p.scenes.filter((s:any)=>s.layout==='line'||s.layout==='reading').map((s:any)=>s.id)};
  const before=lessonView(parsed,start);assert(!before.learningSupport&&!before.answerExplanation&&!before.phoneSupport);assert(!JSON.stringify(before).includes(s.practice.solution.text),'Solution leaked before answer '+row.slug+'/'+s.id);
  const original=legacy.scenes.find((x:any)=>x.id===s.id)!,expected=lessonTransition(legacy,start,original.exercise!.correct,[],false);
  for(const c of s.choices){const result=lessonTransition(parsed,start,c.id,[],false),v=lessonView(parsed,result);assert.equal(result.sceneId,s.id);assert.equal(v.answerExplanation?.correct,c.id===s.exercise.correct);assert.equal(v.answerExplanation?.translation,s.practice.solution.translation);assert.deepEqual(result.flags,start.flags);const after=lessonTransition(parsed,JSON.parse(JSON.stringify(result)),'continue-exercise',[],false);assert.equal(after.sceneId,expected.sceneId);assert.deepEqual(after.flags,expected.flags);assert.deepEqual(after.journal,expected.journal);}
 }
 write(root+'staging/'+row.slug+'.json',p);write(editorial+'accepted/'+row.slug+'.json',overlay);built.push({slug:row.slug,questions:overlay.questions.length,version:p.manifest.version,preservedHash:overlay.preservedHash,hash:hash(p)});
}
write(root+'build-report'+(only?'-'+only:subset?'-subset':'')+'.json',{built,problems});console.log({built:built.length,questions:built.reduce((n,r)=>n+r.questions,0),problems:problems.length,examples:problems.slice(0,3)});
if(problems.length&&!preview)process.exitCode=1;
if(publish){assert(!only&&!preview,'Publish requires the complete course set');assert.equal(rows.length,525);assert.equal(problems.length,0);const protectedFiles=read(root+'protected.json');for(const[path,digest]of Object.entries(protectedFiles))assert.equal(hash(fs.readFileSync(path,'utf8')),digest,'Protected programme changed: '+path);
 const german=read(root+'german-protected.json');assert.equal(german.packages,245);for(const[path,digest]of Object.entries(german.files))assert.equal(hash(fs.readFileSync(path,'utf8')),digest,'Unrelated German content changed: '+path);
 const baseline=read(root+'baseline.json');for(const row of built){const path='content/lessons/'+row.slug+'.json',current=read(path),next=read(root+'staging/'+row.slug+'.json');assert(hash(fs.readFileSync(path,'utf8'))===baseline[path]||hash(current)===hash(next),'Concurrent package edit: '+row.slug);}
 for(const row of built)fs.copyFileSync(root+'staging/'+row.slug+'.json','content/lessons/'+row.slug+'.json');write(editorial+'release.json',{status:'published',version:'1.1.0',date:'2026-11-25',slugs:built.map(r=>r.slug),questions:built.reduce((n,r)=>n+r.questions,0)});console.log('Published final-assessment patches; other course material unchanged.');
}
