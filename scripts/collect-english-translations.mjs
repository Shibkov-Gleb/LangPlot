import fs from'node:fs';const read=p=>JSON.parse(fs.readFileSync(p,'utf8')),texts=new Set();
for(const level of['a1','a2','b1'])for(const section of read('content/courses/en-'+level+'-legacy-catalog.json').sections)for(const l of section.lessons)for(const r of l.routes??[l]){
 const p=read('content/lessons/'+r.slug+'.json');for(const s of p.scenes){if(s.exercise&&p.lesson.notes.find(n=>n.key===s.exercise.skill)?.kind==='grammar'){const answer=s.choices.find(c=>c.id===s.exercise.correct).label;texts.add(s.text.replaceAll('____',answer==='—'?'':answer).replace(/\s+/g,' ').trim());}if(s.layout==='choice')s.choices.forEach(c=>texts.add(c.label));}
}
fs.writeFileSync('content/editorial/english-extra-translations.json',JSON.stringify([...texts],null,2)+'\n');console.log(texts.size);
