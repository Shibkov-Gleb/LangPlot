import fs from 'node:fs';
import assert from 'node:assert/strict';
import {validatePackage,PlayablePackage,initialLessonState,lessonTransition,lessonView,lessonScene,lessonPhoneMode,PhoneFlow,phoneReplies,advancePhone} from '../packages/shared/src/index.ts';
const read=(p:string)=>JSON.parse(fs.readFileSync(p,'utf8')),reports:any[]=[],issues:any[]=[],missingReadingTranslations:any[]=[];
const levels=process.argv.find(a=>a.startsWith('--level='))?.slice(8).split(',')??['a1','a2','b1'];
assert(levels.every(l=>['a1','a2','b1'].includes(l)),'Invalid --level argument');
function checkPhone(p:any,state:any){
 if(lessonPhoneMode(p,state)==='history')return;
 assert(p.lesson.phoneFlow,'Missing scripted flow');
 const flow=PhoneFlow.parse(p.lesson.phoneFlow),queue:any[]=[{flow,stepId:flow.entry,revision:0,completed:false,legacyCompletion:false}],seen=new Set<string>();let completions=0;
 while(queue.length){const session=queue.shift(),id=session.stepId+'/'+session.completed;if(seen.has(id))continue;seen.add(id);if(session.completed){completions++;continue;}const replies=phoneReplies(session,state.flags);assert(replies.length,'Phone dead end '+session.stepId);for(const reply of replies){assert(reply.text&&reply.translation&&reply.response.every(l=>l.text&&l.translation));queue.push(advancePhone(session,reply));}}
 assert(completions,'Phone cannot complete');
}
for(const level of levels){
 const root='content/editorial/de-'+level+'-v4/',path=root+'curriculum.json';if(!fs.existsSync(path))continue;
 const support=read('content/courses/de-'+level+'-v4-language-support.json');
 for(const c of read(path))try{
  const raw=read('content/lessons/'+c.slug+'.json');assert.deepEqual(validatePackage(raw).errors,[],c.slug);const p=PlayablePackage.parse(raw);assert.equal(p.schemaVersion,8);
  const translations=new Map(support.lines.filter((l:any)=>l.packageId===p.manifest.id).map((l:any)=>[l.sceneId,l]));
  for(const s of p.scenes.filter(s=>s.layout==='line'))assert.equal((translations.get(s.id)as any)?.source,s.text,'Missing full translation '+s.id);
  for(const s of p.scenes.filter(s=>s.layout==='reading'&&!/[а-яё]/i.test(s.text)))if((translations.get(s.id)as any)?.source!==s.text)missingReadingTranslations.push({slug:c.slug,scene:s.id,text:s.text});
  const walks=[];
  const scheduled=p.lesson.reviewTemplates.slice(0,2);if(scheduled.length===2){let restored:ReturnType<typeof initialLessonState>={...initialLessonState(p),sceneId:'review.'+scheduled[0]!.skill,reviewQueue:['review.'+scheduled[1]!.skill]};
    for(const t of scheduled){const s=lessonScene(p,restored.sceneId)!;assert(s.exercise?.review);const before=lessonView(p,restored);assert(!before.learningSupport&&!before.answerExplanation,'Review leaked solution');assert(t.practice,'Review missing full feedback');assert(!JSON.stringify(before).includes(t.practice.solution.text),'Review model before attempt');
      const wrong=s.choices.find(x=>x.id!==s.exercise!.correct)!;restored=lessonTransition(p,restored,wrong.id,[],false);const answer=lessonView(p,restored).answerExplanation;assert.equal(answer?.translation,t.practice.solution.translation);assert.equal(answer?.correct,false);restored=lessonTransition(p,JSON.parse(JSON.stringify(restored)),'continue-exercise',[],false);
    }assert.equal(restored.sceneId,p.lesson.phone,'Review queue must return to the phone');
  }
  for(const profile of[false,true]){
   const inherited=Object.fromEntries(p.lesson.carryFlags.filter(k=>k!=='story.route-f').map(k=>[k,profile]));let state=initialLessonState(p,inherited),turns=0;const practiced=new Set<string>(),seenScenes=new Set<string>();
   while(!lessonScene(p,state.sceneId)?.terminal){
    assert(++turns<2000,'Loop');const s=lessonScene(p,state.sceneId)!;assert(s,'Missing scene');seenScenes.add(s.id);
    if(s.layout==='phone'){checkPhone(p,state);state=lessonTransition(p,state,'finish',[],true);continue;}
    assert(s.layout!=='gate','Unresolved gate');
    const v=lessonView(p,state);
    if(s.exercise){
     if(!state.exerciseResult){
      assert(v.practiceHint&&!v.learningSupport&&!v.answerExplanation,'Leaking model');
      assert('practice'in s&&s.practice,'Missing answer breakdown');
      assert(!JSON.stringify(v).includes(s.practice.solution.text),'Full solution in unanswered DTO');
      const answer=profile?s.choices.find(x=>x.id!==s.exercise!.correct)!.id:s.exercise.correct,flags={...state.flags},choiceCount=state.choices.length;
      state=lessonTransition(p,state,answer,[],false);assert.equal(lessonView(p,state).answerExplanation?.correct,!profile);assert.deepEqual(state.flags,flags);assert.equal(state.choices.length,choiceCount+1);
      assert.throws(()=>lessonTransition(p,state,answer,[],false),/INVALID_CHOICE/,'Feedback must accept acknowledgement only');
     }else{practiced.add(s.exercise.skill);const count=state.choices.length;state=lessonTransition(p,JSON.parse(JSON.stringify(state)),'continue-exercise',[],false);assert.equal(state.choices.length,count,'Acknowledgement counted twice');}
    }else{
     const choices=s.choices.filter(x=>!x.condition||(state.flags[x.condition.flag]??false)===x.condition.equals);assert(choices.length,'No valid choice '+s.id);state=lessonTransition(p,state,(profile?choices.at(-1)!:choices[0]!).id,[],true);
    }
   }
   for(const key of c.newVocabulary)assert(practiced.has(key),'Counted skill skipped on path '+key);
   walks.push({profile:profile?'other-decisions-and-wrong-answers':'first-decisions-and-correct-answers',turns,practiced:practiced.size,spokenWords:p.scenes.filter(s=>seenScenes.has(s.id)&&s.layout==='line').reduce((n,s)=>n+s.text.split(/\s+/).length,0)});
  }
  reports.push({slug:c.slug,newVocabulary:c.newVocabulary.length,walks});
 }catch(e){issues.push({slug:c.slug,error:String(e)});}
}
fs.mkdirSync('.local/german-intensive-20261124',{recursive:true});fs.writeFileSync('.local/german-intensive-20261124/check-'+levels.join('-')+'.json',JSON.stringify({reports,issues,missingReadingTranslations},null,2));
assert(reports.length||issues.length,'No packages checked');console.log(JSON.stringify({packages:reports.length,walks:reports.length*2,issues,missingReadingTranslations:missingReadingTranslations.length},null,2));if(issues.length||missingReadingTranslations.length)process.exitCode=1;
