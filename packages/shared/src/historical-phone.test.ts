import{describe,it,expect}from'vitest';
import source from '../../../content/lessons/de-a1-v2-001.json';
import{ContentPackageV5,validatePackage}from'./content';
import{initialState}from'./engine';
import{lessonPhoneMode,lessonPhoneHistory,lessonTransition,lessonView}from'./lesson-engine';

const history={label:'Сохранено до закрытия, 2042',ownerName:'Артём',messages:[{from:'contact' as const,text:'Bist du bereit?'},{from:'player' as const,text:'Ich prüfe zuerst den Ausgang.'}]};
function fixture(){return ContentPackageV5.parse({...source,schemaVersion:5,lesson:{...source.lesson,phoneMode:'history',phoneHistory:history}});}
describe('Historical conversations in edition 5',()=>{
 it('requires an actual dated record and retains older package compatibility',()=>{
  expect(validatePackage(source).valid).toBe(true);
  const p=fixture();expect(validatePackage(p).valid).toBe(true);
  delete p.lesson.phoneHistory;expect(validatePackage(p).errors).toContain('Для исторического телефона нужна сохранённая запись.');
 });
 it('shows a history and finishes without inventing a new exchange',()=>{
  const p=fixture(),state={...initialState(p),sceneId:p.lesson.phone};
  const view=lessonView(p,state);expect(view.phoneMode).toBe('history');expect(view.phoneHistory).toEqual(history);
  expect(()=>lessonTransition(p,state,'finish',[],false)).not.toThrow();
 });
 it('only selects the history on its real conditional branch',()=>{
  const p=fixture();p.lesson.phoneMode='live';delete p.lesson.phoneHistory;
  p.lesson.phoneVariants=[{when:{flag:'de.b1.regime',equals:true},contact:p.lesson.contact,role:'Архив',context:'Запись',openings:['Hallo.','Hallo.'],reply:'Danke.',mode:'history',history}];
  const state={...initialState(p),sceneId:p.lesson.phone};
  expect(lessonPhoneMode(p,state)).toBe('live');expect(()=>lessonTransition(p,state,'finish',[],false)).toThrow();
  state.flags['de.b1.regime']=true;expect(lessonPhoneHistory(p,state)).toEqual(history);expect(()=>lessonTransition(p,state,'finish',[],false)).not.toThrow();
 });
 it('preserves the exact import snapshot through wrong answers and their acknowledgement',()=>{
  const p=fixture(),exercise=p.scenes.find(s=>s.exercise)!;
  const state={...initialState(p),sceneId:exercise.id,storyImport:{version:1 as const,sources:[],facts:{'de.a1.choice-17':false}}};
  const wrong=exercise.choices.find(c=>c.id!==exercise.exercise!.correct)!;
  const next=lessonTransition(p,state,wrong.id,[],false);expect(next.storyImport).toEqual(state.storyImport);
  expect(lessonTransition(p,next,'continue-exercise',[],false).storyImport).toEqual(state.storyImport);
 });
});
