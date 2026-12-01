import {readFileSync,existsSync} from 'node:fs';
import {describe,it,expect} from 'vitest';
import {PlayablePackage,validatePackage} from './content';
import {PhoneFlow,phoneReplies,advancePhone,type PhoneSession} from './phone-flow';
const read=(p:string)=>JSON.parse(readFileSync(new URL('../../../'+p,import.meta.url),'utf8'));
type Level='a1'|'a2'|'b1';
const courses=new Map<Level,PlayablePackage[]>(['a1','a2','b1'].map(level=>[level as Level,read('content/courses/en-'+level+'-v2-catalog.json').sections.flatMap((s:any)=>s.lessons.flatMap((e:any)=>(e.routes??[e]).map((r:any)=>PlayablePackage.parse(read('content/lessons/'+r.slug+'.json')))))]));
function walk(level:Level,route='D',pick=0,ending='r',options?:{witness:boolean;copy:boolean;help:boolean;exit:boolean;finale?:string}){
 const flags:Record<string,boolean>={},words=new Set<string>(),skills=new Set<string>(),visited:string[]=[],phones:string[]=[];
 for(const p of courses.get(level)!){
  if(p.schemaVersion!==7)throw Error('Expected English V7');
  const curriculum=read('content/editorial/en-'+level+'-v2/curriculum.json').find((c:any)=>p.manifest.id.endsWith('.'+c.slug));
  if(curriculum.route!==route&&p.manifest.id.endsWith('b'))continue;
  if(curriculum.route!==route&&curriculum.sources.some((n:number)=>read('content/editorial/en-'+level+'-v2/curriculum.json').some((c:any)=>c.route==='F'&&c.sources.includes(n))))continue;
  let scene=p.scenes.find(s=>s.id===p.entrySceneId)!,guard=0;
  while(!scene.terminal){
   expect(++guard,p.manifest.id+' cycle').toBeLessThan(1500);visited.push(p.manifest.id+'/'+scene.id);
   for(const k of scene.introduces)words.add(k);
   if(scene.exercise){for(const k of scene.exercise.requires)expect(words.has(k),scene.id+' tests unexposed '+k).toBe(true);if(scene.exercise.mode==='recall'&&!scene.exercise.review)skills.add(scene.exercise.skill);}
   if(scene.layout==='phone'){
    let session:PhoneSession={flow:PhoneFlow.parse(p.lesson.phoneFlow),stepId:p.lesson.phoneFlow!.entry,revision:0,completed:false,legacyCompletion:false};
    for(let n=0;n<3&&!session.completed;n++){const reply=phoneReplies(session,flags)[0];expect(reply,p.manifest.id+' no reachable phone answer').toBeDefined();session=advancePhone(session,reply!);}
    expect(session.completed,p.manifest.id+' phone goal never completes').toBe(true);phones.push(p.manifest.id);
   }
   const eligible=scene.choices.filter(c=>!c.condition||(flags[c.condition.flag]??false)===c.condition.equals);
   let c=scene.exercise?eligible.find(c=>c.id===scene.exercise!.correct):eligible[0];
   if(scene.layout==='choice')c=eligible[Math.min(pick,eligible.length-1)];
   if(level==='a2'&&options&&scene.layout==='choice'){
    const n=Number(/^u(\d+)-/.exec(scene.id)?.[1]),value=({21:options.witness,24:options.copy,55:options.help,65:options.exit}as Record<number,boolean>)[n];
    if(value!==undefined)c=eligible.find(c=>c.id.endsWith(value?'choose-a':'choose-b'));
    if(n===85&&scene.id.endsWith('ending-choice')&&options.finale)c=eligible.find(c=>c.id.endsWith('ending-'+options.finale));
   }
   if(level==='b1'&&scene.id==='u282-decision')c=eligible.find(c=>c.setFlags['b1.ending.'+ending]);
   expect(c,p.manifest.id+'/'+scene.id+' missing transition').toBeDefined();Object.assign(flags,c!.setFlags);scene=p.scenes.find(s=>s.id===c!.target)!;
  }
 }
 return{flags,words,skills,visited,phones};
}
describe('English learning editions',()=>{
 for(const level of ['a1','a2','b1']as const)it(level+' validates all packages, translations, guides and local assets',()=>{
  const translations=new Map(read('content/courses/en-'+level+'-v2-language-support.json').lines.map((l:any)=>[l.packageId+'\0'+l.sceneId,l]));
  for(const p of courses.get(level)!){expect(validatePackage(p).errors,p.manifest.id).toEqual([]);if(p.schemaVersion!==7)throw Error('V7');
   for(const r of p.resources)expect(existsSync(new URL('../../../apps/web/public/'+r.path,import.meta.url)),r.path).toBe(true);
   for(const s of p.scenes.filter(s=>s.layout==='line'||s.layout==='reading'&&s.learningOnly))expect(translations.get(p.manifest.id+'\0'+s.id),p.manifest.id+'/'+s.id).toMatchObject({source:s.text});
   expect(p.lesson.notes.filter(n=>!p.lesson.reviewTemplates.some(t=>t.skill===n.key))).toEqual([]);
   for(const g of p.lesson.grammarGuides!)expect(g.sections.length,g.key).toBeGreaterThanOrEqual(3);
  }
 },30000);
 for(const level of ['a1','a2','b1']as const)for(const route of (level==='a2'?['D','F']:['D']))for(const pick of [0,1])it(level+' '+route+' choices '+pick+' covers the programme and completes every phone',()=>{
  const r=walk(level,route,pick,level==='b1'&&pick?'e':'r'),notes=new Map(courses.get(level)!.flatMap(p=>p.lesson.notes.map(n=>[n.key,n]as const))),words=[...notes.values()].filter(n=>n.kind==='word');
  expect(words.length).toBe({a1:842,a2:1126,b1:1160}[level]);expect(words.filter(n=>!r.words.has(n.key))).toEqual([]);
  expect([...r.skills].filter(k=>notes.get(k)?.kind==='grammar')).toHaveLength(32);
  if(level==='a2')expect([...r.skills].filter(k=>notes.get(k)?.kind==='word')).toHaveLength(540);
  if(level==='a1')for(const cb of read('content/editorial/en-a1-v2/callbacks.json'))expect(r.visited.some(s=>s.endsWith('/u'+cb.target+'-callback-'+cb.source+(pick?'-b':'-a')))).toBe(true);
 },30000);
 it('retains the sacrifice ending and its living narrators',()=>{const r=walk('b1','D',0,'s');expect(r.flags['b1.ending.s']).toBe(true);expect(r.visited.some(s=>s.includes('/u288-s-'))).toBe(true);});
 for(const route of['D','F'])it('A2 '+route+' retains witness, copy and rescue combinations and all three endings',()=>{
  for(const witness of[false,true])for(const copy of[false,true])for(const help of[false,true])for(const exit of[false,true]){
   const finale=witness?'h':copy?'f':'p',r=walk('a2',route,0,'r',{witness,copy,help,exit,finale});expect(r.flags['owen.alive']).toBe(help||exit);expect(r.flags['ending.h']).toBe(finale==='h');expect(r.flags['ending.f']).toBe(finale==='f');
  }
  const personal=walk('a2',route,0,'r',{witness:true,copy:true,help:true,exit:true,finale:'p'});expect(personal.flags['ending.h']).toBe(false);expect(personal.flags['ending.f']).toBe(false);
 },120000);
});
