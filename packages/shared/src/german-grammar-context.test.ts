import{readFileSync}from'node:fs';
import{it,expect}from'vitest';
import{PlayablePackage}from'./content';
import{initialLessonState,lessonView}from'./lesson-engine';
import{grammarAnnotationsIndex}from'./grammar-marks';
const content=PlayablePackage.parse(JSON.parse(readFileSync(new URL('../../../content/lessons/de-b1-v2-001.json',import.meta.url),'utf8')));
it('shows grammar hints only for the authored construction in a schema5 line',()=>{
 if(content.schemaVersion!==5)throw Error('Expected schema5');
 const project=grammarAnnotationsIndex({schemaVersion:1,scenes:[]});
 const basic=lessonView(content,{...initialLessonState(content),sceneId:'u1-line-1'});
 expect(basic.text).toBe('Welches Jahr ist hier?');expect(project(content,'u1-line-1',basic).grammarPreview).toEqual([]);
 const scene=content.scenes.find(s=>s.layout==='line'&&s.marks.some(m=>m.note==='de.b1.g01.1'))!;
 const view=project(content,scene.id,lessonView(content,{...initialLessonState(content),sceneId:scene.id}));
 expect(view.grammarPreview).toHaveLength(1);expect(view.grammarPreview![0]!.key).toBe('de.b1.g01.1');
 expect(view.grammarPreview?.some(n=>n.key.includes('.g02'))).toBe(false);
});
