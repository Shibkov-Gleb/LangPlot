import fs from'node:fs';
import{validatePackage,PlayablePackage}from'../packages/shared/src/content.js';
const read=(p:string)=>JSON.parse(fs.readFileSync(p,'utf8'));
const errors:any[]=[];
for(const level of['a1','a2','b1']){
 const catalog=read('content/courses/en-'+level+'-v2-catalog.json');let count=0;
 for(const section of catalog.sections)for(const lesson of section.lessons)for(const r of lesson.routes??[lesson]){
  const p=read('content/lessons/'+r.slug+'.json'),report=validatePackage(p);count++;if(!report.valid)errors.push({slug:r.slug,errors:report.errors});
 }
 console.log(level,count,'checked');
}
fs.writeFileSync('.local/english-rework-2026/package-errors.json',JSON.stringify(errors,null,2)+'\n');console.log('Errors',errors.length,JSON.stringify(errors.slice(0,2)));if(errors.length)process.exitCode=1;
