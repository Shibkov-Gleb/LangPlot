import fs from 'node:fs';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8')),write=(p,d)=>fs.writeFileSync(p,JSON.stringify(d,null,2)+'\n');
const norm=s=>s.toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g,' ').trim();
const surface=s=>s.replace(/\s*\([^)]*\)/g,'').trim();
const corpus=[];
for(const lev of ['a1','a2','b1']){
 const guide=read('content/courses/en-'+lev+'-study-guide.json');
 for(const g of guide.grammar)for(const s of g.sections)for(const e of s.examples??[])corpus.push({en:e.en,ru:e.ru,level:lev});
}
const vocab=read('content/courses/en-a2-language-support.json').vocabulary;
for(const lev of ['a1','a2','b1']){
 const file='content/editorial/en-'+lev+'-v2/examples.json',examples=fs.existsSync(file)?read(file):{},cat=read('content/courses/en-'+lev+'-legacy-catalog.json'),notes=new Map(),lines=[];
 const translations=new Map(read('content/courses/en-'+lev+'-language-support.json').lines.map(l=>[l.packageId+'\0'+l.sceneId,l.translation]));
 for(const section of cat.sections)for(const item of section.lessons)for(const r of item.routes??[item]){
  const p=read('content/lessons/'+r.slug+'.json');for(const n of p.lesson.notes)notes.set(n.key,n);
  for(const s of p.scenes.filter(s=>s.layout==='line'))lines.push({number:item.number,source:p.manifest.id,scene:s.id,en:s.text,ru:translations.get(p.manifest.id+'\0'+s.id),marks:s.marks});
 }
 const pending=[];
 for(const n of notes.values())if(n.kind==='word'&&!examples[n.key]){
  const form=surface(n.title),matches=s=>new RegExp('(^|[^a-z])'+norm(form).replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?=$|[^a-z])').test(norm(s));
  // Independent dictionary situations cannot reveal a later plot beat.
  const v=vocab.find(v=>norm(surface(v.title))===norm(form)&&v.meaning===n.meaning)||vocab.find(v=>norm(v.title)===norm(form)&&norm(v.meaning).split(/[;,]/).some(m=>norm(n.meaning).includes(m.trim())));
  const c=corpus.find(c=>(lev!=='a1'||c.level==='a1')&&matches(c.en)&&c.en.split(/\s+/).length<22);
  const line=lines.find(l=>l.marks?.some(m=>m.note===n.key)&&matches(l.en)&&l.ru);
  if(line)examples[n.key]={en:line.en,ru:line.ru,surface:form,source:'seen-dialogue',sourceScene:line.source+'/'+line.scene};
  else if(v)examples[n.key]={en:v.example,surface:form,source:'independent-dictionary'};
  else if(c)examples[n.key]={en:c.en,ru:c.ru,surface:form,source:'independent-grammar-example'};
  else if(/[.!?]$/.test(form))examples[n.key]={en:form,ru:n.meaning,surface:form,source:'fixed-expression'};
  else pending.push({key:n.key,title:n.title,surface:form,meaning:n.meaning});
 }
 write(file,examples);write('content/editorial/en-'+lev+'-v2/pending-examples.json',pending);
 console.log(lev, Object.keys(examples).length,'ready;',pending.length,'to author');
}
