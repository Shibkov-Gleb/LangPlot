import fs from'node:fs';import assert from'node:assert/strict';
import{PlayablePackage,initialLessonState,lessonTransition,lessonScene,lessonPhoneMode}from'../packages/shared/src/index.ts';
const read=(p:string)=>JSON.parse(fs.readFileSync(p,'utf8')),all=read('content/editorial/de-b1-v4/curriculum.json'),reports:any[]=[];
for(const route of ['D','F'])for(const scenario of['alive','dead','split-alive','split-dead','regime','repair','keep-check']){
 let flags:Record<string,boolean>={'story.route-f':route==='F'},visited:string[]=[],phones:string[]=[],skills=new Set<string>();
 for(let number=1;number<=85;number++){
  const c=all.find((c:any)=>c.number===number&&c.route===route)??all.find((c:any)=>c.number===number&&c.route==='D');assert(c,'Missing chapter '+number);
  const p=PlayablePackage.parse(read('content/lessons/'+c.slug+'.json'));assert.equal(p.schemaVersion,8);let state=initialLessonState(p,flags),guard=0;
  while(!lessonScene(p,state.sceneId)?.terminal){
   assert(++guard<2500,'Loop '+c.slug);const s=lessonScene(p,state.sceneId)!;visited.push(s.id);
   if(s.layout==='phone'){phones.push(lessonPhoneMode(p,state));state=lessonTransition(p,state,'finish',[],true);continue;}
   if(s.exercise){skills.add(s.exercise.skill);state=lessonTransition(p,state,state.exerciseResult?'continue-exercise':s.exercise.correct,[],true);continue;}
   const eligible=s.choices.filter(c=>!c.condition||(state.flags[c.condition.flag]??false)===c.condition.equals);let second=false;
   if(s.layout==='choice'){
    const n=Number(/^u(\d+)-/.exec(s.id)?.[1]);
    if(['dead','split-dead','regime'].includes(scenario)&&[122,141,145].includes(n))second=true;
    if(scenario==='regime'&&n===149)second=true;
    if(scenario.startsWith('split')&&n===166)second=true;
    if(scenario==='repair'&&n===152)second=true;
    if(scenario==='keep-check'&&n===158)second=true;
   }
   const choice=eligible[second?1:0];assert(choice,c.slug+'/'+s.id);state=lessonTransition(p,state,choice.id,[],true);
  }flags={...flags,...state.flags};
 }
 assert.equal(flags['de.b1.regime'],scenario==='regime',scenario+' regime');
 assert.equal(flags['de.b1.alive'],!['dead','split-dead'].includes(scenario),scenario+' life');
 const ending=scenario==='regime'?3:scenario.startsWith('split')?2:scenario==='dead'?1:0;
 if(!visited.includes('u170-epilogue-'+ending+'-0'))console.log({route,scenario,flags,tail:visited.slice(-75)});
 assert(visited.includes('u170-epilogue-'+ending+'-0'),scenario+' intended epilogue');
 for(const n of[0,1,2,3].filter(n=>n!==ending))assert(!visited.includes('u170-epilogue-'+n+'-0'),scenario+' leaked epilogue');
 assert.equal(phones.at(-1),'history');
 if(scenario==='regime'){assert(phones.slice(-4).every(m=>m==='history'),'Invented live final phone');assert(!visited.some(id=>/^u161-x/.test(id)),'Ordinary mission in forced regime');}
 if(['dead','split-dead'].includes(scenario)){assert(visited.includes('u162-document-dead'));assert(!visited.includes('u162-document-alive'));}
 if(['repair','keep-check'].includes(scenario))assert.equal(flags['de.b1.checked'],true);
 for(const k of [...new Set(all.flatMap((c:any)=>c.newVocabulary))]as string[])assert(skills.has(k),'Missing active skill '+k+' '+scenario);
 assert.equal([...skills].filter(k=>/\.g\d/.test(k)).length,64);
 reports.push({route,scenario,ending,chapters:85,skills:skills.size,lastPhones:phones.slice(-4)});
}
fs.writeFileSync('.local/german-intensive-20261124/outcomes.json',JSON.stringify(reports,null,2));console.log(JSON.stringify(reports,null,2));
