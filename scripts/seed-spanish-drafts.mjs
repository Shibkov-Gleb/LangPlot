/** Start missing editorial scenes from exact translated source dialogue. */
import fs from 'node:fs';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
let count=0;
for(const level of ['a1','a2','b1']){
 const dir='content/editorial/es-'+level+'-v2/',units=read(dir+'units.json'),groups=read(dir+'groups.json'),support=read('content/courses/es-'+level+'-language-support.json');
 const tr=new Map(support.lines.map(l=>[l.packageId+'\0'+l.sceneId,l.translation]));fs.mkdirSync(dir+'dialogue-drafts',{recursive:true});
 for(const[i,nums]of groups.entries())for(const route of units.some(u=>u.number===nums[0]&&u.route==='F')?['D','F']:['D']){
  const file=dir+'dialogue-drafts/'+String(i+1).padStart(3,'0')+(route==='F'?'b':'')+'.json';if(fs.existsSync(file))continue;
  const us=nums.map(n=>units.find(u=>u.number===n&&u.route===route)??units.find(u=>u.number===n&&u.route==='D'));
  const p=read('content/lessons/'+us.at(-1).slug+'.json');
  const draft={units:us.map(u=>{const old=read('content/lessons/'+u.slug+'.json');return{source:String(u.number)+(u.route==='F'?'b':''),lines:old.scenes.filter(s=>/^line-\d+$/.test(s.id)).sort((a,b)=>Number(a.id.slice(5))-Number(b.id.slice(5))).map(s=>({speaker:s.speakerId??u.actors[0].id,text:s.text,translation:tr.get(old.manifest.id+'\0'+s.id)??s.text,...(s.caption?{caption:s.caption}:{})})),contexts:[]};}),phone:{contact:p.lesson.contact,goal:'Обсудите конкретный результат текущей сцены.',opening:p.lesson.openings[0],translation:'Сообщение после сцены.',answers:[],closing:'Hasta luego.',closingTranslation:'До скорого.'}};
  fs.writeFileSync(file,JSON.stringify(draft,null,2)+'\n');count++;
 }
}
console.log('Seeded',count,'missing editorial scenes');
