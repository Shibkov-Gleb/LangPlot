import {readFileSync} from 'node:fs';
import {describe,it,expect} from 'vitest';
import {ContentPackageV6, validatePackage} from './content';
import {validateLearningSequence,introducedSkills,supportedExercise} from './learning-sequence';
import {initialLessonState,lessonTransition,lessonView} from './lesson-engine';
const load=(n:number)=>ContentPackageV6.parse(JSON.parse(readFileSync(new URL('../../../content/lessons/de-a1-v3-'+String(n).padStart(3,'0')+'.json',import.meta.url),'utf8')));

describe('Teaching before independent assessment',()=>{
 for(let n=1;n<=5;n++)it('prepares every independent task in A1 lesson '+n+' on either choice',()=>{
  const p=load(n);expect(validatePackage(p).errors).toEqual([]);
  for(const choice of[0,1]){let state=initialLessonState(p),guard=0;while(!p.scenes.find(s=>s.id===state.sceneId)?.terminal){
   expect(++guard).toBeLessThan(1000);const s=p.scenes.find(s=>s.id===state.sceneId)!;
   if(s.exercise?.mode==='recall')expect(s.exercise.requires.every(k=>introducedSkills(p,state).has(k))).toBe(true);
   if(s.exercise?.mode==='supported'){expect(supportedExercise(p,state)).toBe(true);expect(lessonView(p,state).learningSupport?.model).toBeTruthy();}
   const candidates=s.choices.filter(c=>!c.condition||(state.flags[c.condition.flag]??false)===c.condition.equals);
   const selected=s.exercise?candidates.find(c=>c.id===s.exercise!.correct)!:candidates[s.layout==='choice'?choice:0]!;
   state=lessonTransition(p,state,selected.id,[],true);
  }}
 });
 it('rejects a first test even when the answer is taught afterwards',()=>{
  const p=load(1),task=p.scenes.find(s=>s.exercise?.mode==='recall')!;task.exercise!.requires.push('not.yet.taught');
  const end=p.scenes.find(s=>s.terminal)!;end.introduces=['not.yet.taught'];end.layout='reading';
  expect(validateLearningSequence(p).some(e=>e.includes('not.yet.taught'))).toBe(true);
 });
 it('does not treat an example in only one branch as common knowledge',()=>{
  const p=load(1),task=p.scenes.find(s=>s.exercise?.mode==='recall')!,model=p.scenes.find(s=>s.id.startsWith('learn-')&&s.layout==='reading')!;
  model.introduces.push('branch.only');task.exercise!.requires.push('branch.only');
  const before=p.scenes.find(s=>s.choices.some(c=>c.target===model.id))!;
  before.choices.push({id:'bypass',label:'Обойти пример',target:task.id,setFlags:{}});
  expect(validateLearningSequence(p).some(e=>e.includes('branch.only'))).toBe(true);
 });
 it('offers support rather than grading a resumed task whose required examples are absent',()=>{
  const p=load(1),s=p.scenes.find(s=>s.exercise?.mode==='recall')!,state={...initialLessonState(p),sceneId:s.id,visited:[s.id]};
  expect(supportedExercise(p,state)).toBe(true);expect(lessonView(p,state).learningSupport?.mode).toBe('supported');
 });
});
