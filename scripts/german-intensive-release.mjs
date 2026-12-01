import fs from'node:fs';import{read,hash}from'./german-intensive-data.mjs';
export function germanReleaseIssues(level){
 const d='content/editorial/de-'+level+'-v4/',g=read(d+'groups.json'),c=read(d+'curriculum.json'),u=read(d+'units.json'),issues=[];
 for(const file of['pending','review-pending','receptive-review-pending'])if(read(d+file+'.json').length)issues.push(file+' is not empty');
 if(g.some(g=>g.newVocabulary.length<10))issues.push('A lesson has fewer than ten new active units');
 const expected=g.reduce((n,g)=>n+(u.some(u=>u.source===g.sources[0]&&u.route==='F')?2:1),0);if(c.length!==expected)issues.push('Incomplete course: '+c.length+'/'+expected);
 const grammar=new Set(c.flatMap(c=>c.allSkills).filter(k=>/\.g\d/.test(k)));if(grammar.size!==64)issues.push('Grammar coverage '+grammar.size+'/64');
 const novel=g.flatMap(g=>g.newVocabulary);if(new Set(novel).size!==novel.length)issues.push('A new active skill is counted twice');
 const guide=read('content/courses/de-'+level+'-v4-study-guide.json');
 for(const row of c){const t=guide.lessons[row.slug];if(!t?.grammarKeys?.length||!t?.vocabulary?.length)issues.push('Missing study topics '+row.slug);}
 for(const row of c){const p=read('content/lessons/'+row.slug+'.json');if(p.schemaVersion!==8)issues.push('Wrong schema '+row.slug);if(p.manifest.version!==read(d+'edition.json').version)issues.push('Wrong pin '+row.slug);for(const r of p.resources)if(!fs.existsSync('apps/web/public/'+r.path))issues.push('Missing resource '+r.path);}
 const old=read('content/courses/de-'+level+'-v3-story.json'),current=read('content/courses/de-'+level+'-v4-story.json');if(old.discoveries.some(x=>!current.discoveries.some(y=>x.id===y.id)))issues.push('A journal discovery was lost');
 return issues;
}
export function germanBaselineIssues(){return Object.entries(read('.local/german-intensive-20261124/baseline.json')).filter(([path,digest])=>hash(fs.readFileSync(path))!==digest).map(([path])=>'Changed archived package: '+path);}
