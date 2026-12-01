import fs from 'node:fs';
import {describe,it,expect} from 'vitest';
import {PlayablePackage,validatePackage} from './content';
import {validateLearningSequence} from './learning-sequence';
import {initialLessonState,lessonScene,lessonTransition,lessonView,lessonPhoneMode} from './lesson-engine';
import {matchPhoneReply,phoneReplies} from './phone-flow';
import type {GameState} from './contracts';
const root=new URL('../../../',import.meta.url);
const read=(p:string)=>JSON.parse(fs.readFileSync(new URL(p,root),'utf8'));
type CourseRow={slug:string;routes?:{route:string;slug:string}[]};
type Course={level:string;prefix:string;rows:CourseRow[];groups:number[][];packages:{slug:string;p:Extract<PlayablePackage,{schemaVersion:7}>}[];guide:any};
const courses:Course[]=['a1','a2','b1'].map(level=>{
 const prefix='es-'+level+'-v2',catalog=read('content/courses/'+prefix+'-catalog.json');
 const rows=catalog.sections.flatMap((s:any)=>s.lessons);
 return{level,prefix,rows,groups:read('content/editorial/'+prefix+'/play-groups.json') as number[][],
  packages:rows.flatMap((r:any)=>(r.routes??[r]).map((v:any)=>({slug:v.slug,p:PlayablePackage.parse(read('content/lessons/'+v.slug+'.json')) as Extract<PlayablePackage,{schemaVersion:7}>}))),
  guide:read('content/courses/'+prefix+'-study-guide.json')};
});
const prepared={'es.b1.method':true,'es.b1.operator':true,'es.b1.evacuation':true,'es.b1.safe-confirmed':true};
function advance(p:PlayablePackage,state:GameState,id?:string){const s=lessonScene(p,state.sceneId)!;return lessonTransition(p,state,state.exerciseResult?'continue-exercise':id??s.exercise?.correct??s.choices[0]!.id,[],true);}
function until(p:PlayablePackage,state:GameState,target:string){for(let i=0;i<900;i++){if(state.sceneId===target)return state;const s=lessonScene(p,state.sceneId)!;if(s.terminal)throw Error('Missed '+target);state=advance(p,state,s.choices.find(c=>c.id.endsWith('-read-report'))?.id);}throw Error('Loop '+target);}
function finish(p:PlayablePackage,flags:Record<string,boolean>={},pick=0){let state=initialLessonState(p,flags);for(let i=0;i<950;i++){const s=lessonScene(p,state.sceneId)!;if(s.terminal)return state;
 const visible=lessonView(p,state).choices;const c=s.exercise?.correct??visible.find(c=>c.id.endsWith('-read-report')||c.id.endsWith('-choose-safe')||c.id.endsWith('-return-checks'))?.id??visible[Math.min(pick,visible.length-1)]?.id;
 state=advance(p,state,s.id==='u177-decision'?'u177-decision-0':c);}throw Error('Unfinished '+p.manifest.id+':'+state.sceneId);}
function source(n:number){const c=courses[2]!,i=c.groups.findIndex(g=>g.includes(n));return c.packages.find(x=>x.slug===c.prefix+'-'+String(i+1).padStart(3,'0'))!.p;}
describe('Spanish contextual learning editions',()=>{
 it('validates teaching before recall and retains curriculum on both routes',()=>{
  for(const [index,c]of courses.entries()){
   for(const {slug,p}of c.packages){expect(validatePackage(p).errors,slug).toEqual([]);expect(validateLearningSequence(p),slug).toEqual([]);expect(p.scenes.some(s=>/^u\d+-word-\d+$/.test(s.id)),slug).toBe(false);}
   for(const alternate of [false,true]){const selected=c.rows.map((r:any)=>r.routes?.find((v:any)=>v.route===(alternate?'F':'D'))?.slug??r.slug);const skills=new Set(c.packages.filter(x=>selected.includes(x.slug)).flatMap(({p})=>p.scenes.flatMap(s=>s.exercise?.mode==='recall'?[s.exercise.skill]:[])));
    expect([...skills].filter(k=>k.includes('.v')).length,c.level).toBe([846,1040,1232][index]);expect(new Set([...skills].filter(k=>k.includes('.g')).map(k=>k.replace(/-q[\da-f]+$/,''))).size,c.level).toBe([32,36,40][index]);
   }
  }
 },60000);
 it('finishes every route and keeps supported errors outside assessment',()=>{
  for(const c of courses)for(const {slug,p}of c.packages)for(const pick of [0,1])expect(finish(p,prepared,pick).sceneId,slug).toBe('end');
  const p=courses[0]!.packages[0]!.p,s=p.scenes.find(s=>s.exercise?.mode==='supported')!;let state={...initialLessonState(p),sceneId:s.id};const bad=s.choices.find(c=>c.id!==s.exercise!.correct)!;const result=advance(p,state,bad.id);expect(result.exerciseResult?.selectedChoiceId).toBe(bad.id);expect(result.flags).toEqual(state.flags);
 },60000);
 it('matches every visible template locally and preserves historical translations',()=>{
  for(const c of courses)for(const {p}of c.packages){if(p.schemaVersion!==7)throw Error('V7 expected');const flow=p.lesson.phoneFlow!;for(const flags of [{...prepared,'es.b1.death-confirmed':false},{...prepared,'es.b1.death-confirmed':true}]){
   const session={flow,stepId:flow.entry,revision:0,completed:false,legacyCompletion:false};for(const reply of phoneReplies(session,flags))expect(matchPhoneReply(session,reply.text,flags,reply.id)?.id).toBe(reply.id);
  }}
  for(const n of [178,179,180]){const p=source(n),state=finish(p,{...prepared,'es.b1.death-confirmed':true});expect(lessonPhoneMode(p,state)).toBe('history');const history=lessonView(p,state).phoneHistory!;expect(history.messages.every(m=>m.translation)).toBe(true);}
 });
 it('requires all preparation, keeps previews reversible and requires explicit fatal confirmation',()=>{
  const p=source(177);for(const method of [false,true])for(const operator of [false,true])for(const evacuation of [false,true]){let state=until(p,initialLessonState(p,{'es.b1.method':method,'es.b1.operator':operator,'es.b1.evacuation':evacuation}),'u177-final-menu');state=advance(p,state,'u177-choose-safe');expect(state.sceneId).toBe(!method?'u177-missing-method':!operator?'u177-missing-operator':!evacuation?'u177-missing-exit':'u177-arrival');expect(state.flags['es.b1.dead']).not.toBe(true);}
  let state=until(p,initialLessonState(p,{}),'u177-final-menu');state=advance(p,state,'u177-preview-sacrifice');expect(state.sceneId).toBe('u177-death.arrival');expect(state.flags['es.b1.death-confirmed']).not.toBe(true);state=until(p,state,'u177-death.decision');expect(advance(p,state,'u177-death.decision-1').sceneId).toBe('u177-preparation-menu');const accepted=advance(p,state,'u177-death.decision-0');expect(accepted.flags['es.b1.death-confirmed']).toBe(true);expect(finish(source(178),accepted.flags).flags['es.b1.dead']).toBe(true);
 });
 it('carries the chosen operator and exit into the actual rescue',()=>{
  for(const paloma of [false,true])for(const service of [false,true]){const p=source(178),state=finish(p,{...prepared,'es.b1.operator-paloma':paloma,'es.b1.service-exit':service});expect(state.visited).toContain(!paloma&&!service?'u178-arrival':'u178-arrival-'+(paloma?'paloma':'ines')+'-'+(service?'service':'gallery'));expect(state.flags['es.b1.dead']).not.toBe(true);}
 });
});
