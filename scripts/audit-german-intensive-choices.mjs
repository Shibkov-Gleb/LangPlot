import fs from'node:fs';import{read,write,surface}from'./german-intensive-data.mjs';
const levels=process.argv.find(a=>a.startsWith('--level='))?.slice(8).split(',')??['a1','a2','b1'],priorTokens=new Set(),priorNotes=[];
const tokens=text=>text.match(/[\p{L}]+/gu)?.map(s=>s.toLocaleLowerCase('de'))??[];
for(const level of['a1','a2','b1']){
 const root='content/editorial/de-'+level+'-v4/';if(!fs.existsSync(root+'curriculum.json'))continue;
 const rows=[],curriculum=read(root+'curriculum.json'),allTexts=[];let known=new Set(priorTokens),notes=[...priorNotes],noteIds=new Set(notes.map(n=>n.key));
 for(const number of [...new Set(curriculum.map(c=>c.number))]){
  const variants=curriculum.filter(c=>c.number===number),packages=variants.map(c=>read('content/lessons/'+c.slug+'.json'));
  for(const p of packages){for(const n of p.lesson.notes)if(!noteIds.has(n.key)){notes.push(n);noteIds.add(n.key);}for(const s of p.scenes.filter(s=>s.layout==='line'||s.layout==='reading'))for(const token of tokens(s.text))known.add(token);}
  for(const p of packages)for(const s of [...p.scenes.filter(s=>s.exercise),...p.lesson.reviewTemplates.map(t=>({id:'review.'+t.skill,exercise:{skill:t.skill,correct:'answer'},caption:t.caption,choices:[{id:'answer',label:t.answer},...t.wrong.map((label,i)=>({id:'wrong'+i,label}))]}))])for(const choice of s.choices){
   const unknown=tokens(choice.label).filter(token=>!known.has(token)&&!notes.some(n=>n.kind==='word'&&tokens(surface(choice.label,n.title)??'').includes(token)));
   if(unknown.length)rows.push({slug:p.manifest.id.split('.').at(-1),scene:s.id,target:s.exercise.skill,choice:choice.label,correct:choice.id===s.exercise.correct,unknown,caption:s.caption});
  }
 }
 if(levels.includes(level)){write('.local/german-intensive-20261124/choices-'+level+'.json',rows);console.log(level,rows.length,'choices need word/form review');console.log(rows.slice(0,40));}
 for(const t of known)priorTokens.add(t);for(const n of notes)if(!priorNotes.some(p=>p.key===n.key))priorNotes.push(n);
}
