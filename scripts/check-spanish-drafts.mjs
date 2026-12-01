import fs from 'node:fs';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const report=[];let files=0;
const n=s=>s?.normalize('NFKC').toLocaleLowerCase('es');
for(const level of ['a1','a2','b1']){
 const dir='content/editorial/es-'+level+'-v2/',units=read(dir+'units.json'),overrides=fs.existsSync(dir+'opening.json')?read(dir+'opening.json'):{};
 if(!fs.existsSync(dir+'dialogue-drafts'))continue;
 for(const file of fs.readdirSync(dir+'dialogue-drafts').filter(f=>f.endsWith('.json'))){
  const draft=read(dir+'dialogue-drafts/'+file),issues=[];files++;
  for(const unit of draft.units??[]){
   if(overrides[unit.source])continue;
   const u=units.find(u=>String(u.number)+(u.route==='F'?'b':'')===String(unit.source));if(!u){issues.push('Unknown source '+unit.source);continue;}
   const actors=new Set(u.actors.map(a=>a.id));
   if(unit.lines?.length<8)issues.push('Source '+unit.source+': expand the short dialogue into 10–16 purposeful lines.');
   for(const [i,line]of (unit.lines??[]).entries()){if(!line.translation||!/[а-яА-ЯёЁ]/.test(line.translation))issues.push('Source '+unit.source+': Russian translation missing at '+i);if(!actors.has(line.speaker))issues.push('Source '+unit.source+': speaker '+line.speaker+' not in this scene. Use only '+[...actors].join(', '));}
   const contexts=unit.contexts??[];
   for(const note of u.notes.filter(n=>n.kind==='word')){
    const c=contexts.find(c=>c.key===note.key);
    if(!c){issues.push('Source '+unit.source+': missing contextual use of '+note.key+' '+note.title+' = '+note.meaning);continue;}
    if(!unit.lines[c.line]?.text.includes(c.surface)){
     const line=unit.lines.findIndex(l=>l.text.includes(c.surface));if(line>=0)c.line=line;
     else{let fixed=false;for(const[i,l]of unit.lines.entries()){const at=n(l.text).indexOf(n(c.surface));if(at>=0){c.line=i;c.surface=l.text.slice(at,at+c.surface.length);fixed=true;break;}}if(!fixed)issues.push('Source '+unit.source+': '+note.key+' surface '+c.surface+' not present in any line. Use this word naturally and fix exact context surface and index.');}
    }
   }
   const allowed=new Set(u.notes.map(n=>n.key));unit.contexts=contexts.filter(c=>allowed.has(c.key));
  }
  if(!draft.phone?.answers?.length)issues.push('Missing authored phone.');
  fs.writeFileSync(dir+'dialogue-drafts/'+file,JSON.stringify(draft,null,2)+'\n');
  if(issues.length)report.push({level,file,issues});
 }
}
fs.mkdirSync('.local/spanish-learning-2026',{recursive:true});fs.writeFileSync('.local/spanish-learning-2026/draft-issues.json',JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({files,filesWithIssues:report.length,issues:report.reduce((n,r)=>n+r.issues.length,0),sample:report.slice(0,3)},null,2));
