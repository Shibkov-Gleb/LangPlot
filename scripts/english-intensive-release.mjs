import fs from'node:fs';import{read}from'./english-intensive-data.mjs';import{acceptedDraft}from'./english-intensive-draft.mjs';
export function editionCompletionIssues(e,groups,units,curriculum){
 const issues=[];if(!e.assemblySealed)issues.push('Assembly is not sealed');
 const expected=groups.reduce((n,g)=>n+(units.some(u=>u.number===g.sources[0]&&u.route==='F')?2:1),0);
 if(curriculum.length!==expected)issues.push('Only '+curriculum.length+' of '+expected+' lesson variants are built');
 for(const g of groups)if(g.newVocabulary.length<10)issues.push('Lesson '+g.number+' has fewer than 10 new active units');
 return issues;
}
export function speechIsRequired(edition){
 return !(edition.audio?.status==='deferred'&&edition.audio?.decision==='user'&&edition.audio?.reason?.trim());
}
export function englishReleaseIssues(level){
 const dir='content/editorial/en-'+level+'-v3/',e=read(dir+'edition.json'),groups=read(dir+'groups.json'),units=read(dir+'units.json');
 const curriculum=fs.existsSync(dir+'curriculum.json')?read(dir+'curriculum.json'):[];
 const issues=editionCompletionIssues(e,groups,units,curriculum);
 for(const c of curriculum){
  try{acceptedDraft(dir,String(c.number).padStart(3,'0')+(c.route==='F'?'b':''),{sealed:e.assemblySealed});}catch(error){issues.push(String(error.message));}
  const p=read('content/lessons/'+c.slug+'.json');if(p.manifest.version!==e.version)issues.push('Version mismatch '+c.slug);
  if(speechIsRequired(e)&&p.scenes.some(s=>s.layout==='line'&&!s.voiceId))issues.push('Missing speech '+c.slug);
  for(const s of p.scenes.filter(s=>s.voiceId)){const r=p.resources.find(r=>r.id===s.voiceId);if(!r||!fs.existsSync('apps/web/public/'+r.path))issues.push('Missing speech file '+c.slug+'/'+s.id);}
 }
 return issues;
}
