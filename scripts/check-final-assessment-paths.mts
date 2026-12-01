import fs from'node:fs';import assert from'node:assert/strict';import{PlayablePackage,initialLessonState,lessonScene,lessonView,lessonTransition,lessonPhoneMode}from'../packages/shared/src/index.ts';
const root='.local/final-assessments-20261125/',read=(p:string)=>JSON.parse(fs.readFileSync(p,'utf8')),index=read(root+'index.json'),cache=new Map<string,any>(),reports:any[]=[];
function pair(slug:string){if(!cache.has(slug))cache.set(slug,{old:PlayablePackage.parse(read(root+'baseline/'+slug+'.json')),next:PlayablePackage.parse(read(root+'staging/'+slug+'.json'))});return cache.get(slug);}
function choice(scene:any,state:any,profile:any,visits:Map<string,number>){const count=(visits.get(scene.id)??0)+1;visits.set(scene.id,count);const eligible=scene.choices.filter((c:any)=>!c.condition||(state.flags[c.condition.flag]??false)===c.condition.equals);let selected=eligible[scene.layout==='choice'?Math.min(profile.pick??0,eligible.length-1):0];if(scene.layout!=='choice')return selected;
 const source=Number(/^u(\d+)-/.exec(scene.id)?.[1]);
 if(profile.a2){const option=({21:profile.a2.witness,24:profile.a2.copy,55:profile.a2.help,65:profile.a2.exit}as any)[source];if(option!==undefined)selected=eligible.find((c:any)=>c.id.endsWith(option?'choose-a':'choose-b'));if(source===85&&scene.id.endsWith('ending-choice'))selected=eligible.find((c:any)=>c.id.endsWith('ending-'+profile.a2.finale));}
 if(profile.b1){const key=({96:'team',228:'team',168:'route',252:'route',180:'pact',190:'pact'}as any)[source];if(key)selected=eligible.find((c:any)=>c.id.endsWith(profile.b1[key]?'choose-a':'choose-b'));if(scene.id==='u282-decision')selected=eligible.find((c:any)=>c.setFlags['b1.ending.'+profile.b1.ending]);}
 if(profile.alternate&&scene.layout==='choice')selected=eligible[(source+(profile.pick??0))%eligible.length];
 // The existing Spanish preparation hub deliberately lets players return and
 // repeat checks. Exercise that detour once, then choose its explicit exit.
 if(scene.id.endsWith('-report-preparation')&&(count>1||profile.prepare!==undefined))selected=eligible.find((c:any)=>c.id.endsWith(count>1?'-read-report':'-repair-report'));
 if(scene.id.endsWith('-preparation-menu')&&profile.prepare!==undefined)selected=eligible[profile.prepare];
 if(scene.id.endsWith('-preparation-menu')&&count>1)selected=eligible.find((c:any)=>c.id.endsWith('-return-checks'));
 // The last Spanish decision has an intentional preview/cancel loop. Confirm
 // the selected ending; if the safe plan is incomplete, visit its three actual
 // preparation actions before returning to the readiness screen.
 if(scene.id==='u177-preparation-menu')selected=eligible[Math.min(count-1,3)];
 if(scene.id==='u177-decision'||scene.id==='u177-death.decision')selected=eligible[0];
 assert(selected,'Missing story choice '+scene.id);return selected;
}
function walk(language:string,level:string,route:string,profile:any){const rows=index.filter((r:any)=>r.language===language&&r.level===level&&(r.shared||r.route===route));let flags:Record<string,boolean>={'story.route-f':route==='F'},independent=0,guided=0,chapters=0;const endingScenes:string[]=[],phones:string[]=[],skills=new Set<string>();
 for(const row of rows){const{old,next}=pair(row.slug);let a=initialLessonState(old,flags),b=initialLessonState(next,flags),guard=0;const seen=new Set<string>(),visits=new Map<string,number>();
  while(!lessonScene(old,a.sceneId)!.terminal){assert(++guard<2500,'Loop '+row.slug+'/'+a.sceneId+' '+JSON.stringify({profile,visits:[...visits.entries()].filter(([,n])=>n>1)}));assert.equal(a.sceneId,b.sceneId);assert.deepEqual(a.flags,b.flags);assert.deepEqual(a.journal,b.journal);const s:any=lessonScene(old,a.sceneId)!,t:any=lessonScene(next,b.sceneId)!;for(const key of s.introduces)seen.add(key);if(/^u28[3-8]-[rse]-|ending|epilogue/.test(s.id))endingScenes.push(row.slug+'/'+s.id);
   if(s.exercise){for(const key of s.exercise.requires??[])assert(seen.has(key),'Test before its example '+row.slug+'/'+s.id+'/'+key);skills.add(s.exercise.skill);const correct=s.choices.find((c:any)=>c.id===s.exercise.correct);a=lessonTransition(old,a,correct.id,[],true);
    if(t.practice){independent++;const v=lessonView(next,b);assert(!v.learningSupport&&!v.answerExplanation&&!v.phoneSupport);assert.equal(v.practiceHint,t.practice.hint);assert.equal(v.choices.length,3);assert(!JSON.stringify(v).includes(t.practice.solution.text));const selected=profile.wrong?t.choices.find((c:any)=>c.id!==t.exercise.correct):t.choices.find((c:any)=>c.id===t.exercise.correct);const before=b;b=lessonTransition(next,b,selected.id,[],true);assert.deepEqual(b.flags,before.flags);assert.deepEqual(b.journal,before.journal);assert.equal(lessonView(next,b).answerExplanation?.correct,!profile.wrong);b=lessonTransition(next,JSON.parse(JSON.stringify(b)),'continue-exercise',[],true);
    }else{guided++;b=lessonTransition(next,b,t.exercise.correct,[],true);assert(!b.exerciseResult);}
   }else{if(s.layout==='phone'){assert.equal(lessonPhoneMode(old,a),lessonPhoneMode(next,b));phones.push(lessonPhoneMode(next,b));}const selected=choice(s,a,profile,visits);a=lessonTransition(old,a,selected.id,[],true);b=lessonTransition(next,b,selected.id,[],true);}
   assert.equal(a.sceneId,b.sceneId);assert.deepEqual(a.flags,b.flags);assert.deepEqual(a.journal,b.journal);assert.deepEqual(a.visited,b.visited);
  }flags={...a.flags,'story.route-f':route==='F'};chapters++;
 }
 return{language,level,route,profile,chapters,independent,guided,skills:skills.size,finalFlags:flags,lastPhones:phones.slice(-3),endingScenes};
}
for(const language of['en','es'])for(const level of['A1','A2','B1'])for(const route of index.some((r:any)=>r.language===language&&r.level===level&&!r.shared)?['D','F']:['D'])for(const pick of[0,1])reports.push(walk(language,level,route,{pick,wrong:pick===1}));
for(const level of['A1','A2','B1'])for(const route of['D','F'])for(const pick of[0,1])reports.push(walk('es',level,route,{pick,alternate:true,wrong:pick===1}));
for(const route of['D','F'])for(const prepare of[0,1,2,3])for(const pick of[0,1])reports.push(walk('es','B1',route,{prepare,pick,wrong:pick===1}));
for(const route of['D','F'])for(const witness of[false,true])for(const copy of[false,true])for(const help of[false,true])for(const exit of[false,true])for(const finale of['p',...(copy?['f']:[]),...(witness?['h']:[])]){const r=walk('en','A2',route,{a2:{witness,copy,help,exit,finale}});assert.equal(r.finalFlags['owen.alive'],help||exit);assert.equal(r.finalFlags['ending.h'],finale==='h');assert.equal(r.finalFlags['ending.f'],finale==='f');reports.push(r);}
for(const team of[false,true])for(const route of[false,true])for(const pact of[false,true])for(const ending of['e','s',...(team&&route&&pact?['r']:[])]){const r=walk('en','B1','D',{b1:{team,route,pact,ending}});assert(r.endingScenes.some(s=>s.includes('/u288-'+ending+'-')));reports.push(r);}
const report={paths:reports.length,chapterWalks:reports.reduce((n,r)=>n+r.chapters,0),independentAnswers:reports.reduce((n,r)=>n+r.independent,0),allBranchesAndPhonesUnchanged:true,results:reports};fs.writeFileSync(root+'path-report.json',JSON.stringify(report,null,2)+'\n');console.log({paths:report.paths,chapterWalks:report.chapterWalks,independentAnswers:report.independentAnswers,allBranchesAndPhonesUnchanged:true});
