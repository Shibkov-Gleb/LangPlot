import fs from'node:fs';import assert from'node:assert/strict';import{root,read,write,hash,tokens,target,intersection,mustLanguage,packageRows}from'./assessment-data.mjs';
import{expandedLanguage}from'./assessment-inflections.mjs';
const rows=packageRows(),all=[],report=[],baseline=fs.existsSync(root+'baseline.json')?read(root+'baseline.json'):{},retargetFile='content/editorial/final-assessments-20261125/retargets.json',retargets=fs.existsSync(retargetFile)?read(retargetFile):{};
for(const language of['en','es']){
 let priorLevel=new Set();
 for(const level of['A1','A2','B1']){
  const course=rows.filter(r=>r.language===language&&r.level===level),history={D:new Set(priorLevel),F:new Set(priorLevel)},ends=[];
  for(const row of course){
   const path='content/lessons/'+row.slug+'.json',snapshot=root+'baseline/'+row.slug+'.json';
   if(!fs.existsSync(snapshot)){assert(!baseline[path],'Missing frozen snapshot');fs.mkdirSync(root+'baseline',{recursive:true});fs.copyFileSync(path,snapshot);baseline[path]=hash(fs.readFileSync(path,'utf8'));}
   const p=read(snapshot),prior=row.shared?intersection([history.D,history.F]):history[row.route],known=mustLanguage(p),notes=new Map(p.lesson.notes.map(n=>[n.key,n])),names=new Set(p.characters.flatMap(c=>tokens(c.name)).filter(t=>t.length>1));
   const supplied=new Set(p.scenes.flatMap(s=>['line','reading'].includes(s.layout)?[s.text]:s.support?[s.support.model]:[]).map(s=>s.normalize('NFC')));
   const questions=p.scenes.filter(target).map(s=>{
    const originalAnswer=s.choices.find(c=>c.id===s.exercise.correct).label;
    const retarget=retargets[row.slug+'/'+s.id];if(retarget){assert.equal(retarget.skill,s.exercise.skill);assert.equal(retarget.originalAnswer,originalAnswer);}
    const answer=retarget?.answer??(row.slug==='es-a1-v2-001'&&s.id==='practice-1-es-a1-g31-q86fb2688-recall'?'Hola':row.slug==='es-a1-v2-003'&&s.id==='practice-6-es-a1-g31-q0671ebf6-recall'?'teléfono':originalAnswer);
    const spelling=retarget?.spelling??originalAnswer!==answer,allowed=new Set([...expandedLanguage(new Set([...prior,...(known.before.get(s.id)??[])]),language),...names,...tokens(answer)]),note=notes.get(s.exercise.skill);
    const contexts=p.scenes.filter(x=>['line','reading'].includes(x.layout)&&x.marks.some(m=>m.note===s.exercise.skill)).map(x=>x.text).slice(0,5);
    return{id:s.id,skill:s.exercise.skill,kind:note?.kind??'word',term:note?.title,meaning:note?.meaning,answer,originalAnswer,spelling,zeroArticle:answer==='—',oldPrompt:s.text,oldChoices:s.choices.map(c=>c.label),oldModel:s.support?.model,examples:contexts,allowed:[...allowed].sort(),requires:s.exercise.requires??[]};
   });
   const input={slug:row.slug,language,level,number:row.number,route:row.route,shared:row.shared,version:p.manifest.version,baselineHash:baseline[path],title:p.manifest.title,sourceText:[...supplied],questions};
   const inputFile=root+'inputs/'+row.slug+'.json',previous=fs.existsSync(inputFile)?read(inputFile):undefined,draftFile='content/editorial/final-assessments-20261125/drafts/'+row.slug+'.json';
   const stripAllowed=x=>({...x,questions:x.questions.map(({allowed,answer,spelling,...q})=>q)});
   if(previous&&fs.existsSync(draftFile)&&hash(stripAllowed(previous))===hash(stripAllowed(input))){const draft=read(draftFile);if(draft.hash===hash(previous)){const changed=input.questions.filter(q=>{const old=previous.questions.find(s=>s.id===q.id);return old.answer!==q.answer||old.spelling!==q.spelling;});for(const q of changed)assert(retargets[row.slug+'/'+q.id],'Unapproved answer migration');const ids=new Set(changed.map(q=>q.id));draft.questions=draft.questions.filter(q=>!ids.has(q.id));for(const field of['reviewed','translationReviewed','questionIssues'])for(const id of ids)if(draft[field])delete draft[field][id];draft.hash=hash(input);write(draftFile,draft);}}
   write(inputFile,input);all.push({...row,questions:questions.length,hash:hash(input)});report.push({slug:row.slug,questions:questions.length});
   const learned=new Set([...prior,...known.end]);if(row.shared){for(const route of['D','F'])history[route]=new Set([...history[route],...learned]);}else history[row.route]=new Set([...history[row.route],...learned]);
   ends.push(learned);
  }
  priorLevel=intersection([history.D,history.F]);
 }
}
write(root+'baseline.json',baseline);write(root+'index.json',all);
const protectedFiles=['content/courses/editions.json',...rows.flatMap(r=>['catalog','study-guide','language-support','review','story'].map(s=>'content/courses/'+r.prefix+'-'+s+'.json'))].filter(p=>fs.existsSync(p));
if(!fs.existsSync(root+'protected.json'))write(root+'protected.json',Object.fromEntries([...new Set(protectedFiles)].map(p=>[p,hash(fs.readFileSync(p,'utf8'))])));
console.log({packages:all.length,questions:all.reduce((n,r)=>n+r.questions,0)});
