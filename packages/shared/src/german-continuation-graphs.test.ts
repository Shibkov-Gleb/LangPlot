import{readFileSync,existsSync}from'node:fs';
import{describe,it,expect}from'vitest';
import{PlayablePackage,validatePackage}from'./content';
const read=(p:string)=>JSON.parse(readFileSync(new URL('../../../'+p,import.meta.url),'utf8'));
describe('Reworked German graph preservation',()=>{
 for(const lower of ['a2','b1']){
 const path='content/editorial/de-'+lower+'-v2/source-map.json';if(!existsSync(new URL('../../../'+path,import.meta.url)))continue;
 it(lower+' retains every source decision and conditional branch',()=>{
  const map=read(path)as {source:number;alternate:boolean;slug:string}[];
  for(const row of map){
   const old=PlayablePackage.parse(read('content/lessons/de-'+lower+'-'+String(row.source).padStart(3,'0')+(row.alternate?'b':'')+'.json'));
   const current=PlayablePackage.parse(read('content/lessons/'+row.slug+'.json'));
   for(const scene of old.scenes.filter(s=>s.layout==='choice'||s.layout==='branch')){
    const copied=current.scenes.find(s=>s.id==='u'+row.source+'-'+scene.id);expect(copied,old.manifest.id+'/'+scene.id).toBeDefined();
    expect(copied!.choices.map(c=>({id:c.id,condition:c.condition,setFlags:c.setFlags,label:c.label}))).toEqual(scene.choices.map(c=>({id:c.id,condition:c.condition,setFlags:c.setFlags,label:c.label})));
   }
  }
 },30000);
 it(lower+' validates every assembled package and supplies translations for every spoken line',()=>{
  const map=read(path)as {slug:string}[],slugs=[...new Set(map.map(x=>x.slug))];
  const support=read('content/courses/de-'+lower+'-v2-language-support.json');
  for(const slug of slugs){const p=PlayablePackage.parse(read('content/lessons/'+slug+'.json'));expect(validatePackage(p).errors,slug).toEqual([]);for(const s of p.scenes.filter(s=>s.layout==='line'))expect(support.lines.some((l:any)=>l.packageId===p.manifest.id&&l.sceneId===s.id&&l.source===s.text&&l.translation)).toBe(true);}
 });
 }
});
