import fs from 'node:fs';
const path='content/courses/editions.json',rows=JSON.parse(fs.readFileSync(path,'utf8')),active=process.argv.includes('--activate');
const original=JSON.parse(fs.readFileSync('content/courses/catalog.json','utf8'));
for(const level of ['a1','a2','b1']){const legacy='content/courses/es-'+level+'-legacy-catalog.json';if(!fs.existsSync(legacy))fs.writeFileSync(legacy,JSON.stringify(original.find(c=>c.language==='es'&&c.level===level.toUpperCase()),null,2)+'\n');}
for(const level of ['a1','a2','b1']){const edition=JSON.parse(fs.readFileSync('content/editorial/es-'+level+'-v2/edition.json','utf8'));let row=rows.find(r=>r.id===edition.id);if(!row){row={language:'es',level:level.toUpperCase(),id:edition.id,prefix:'es-'+level+'-v2',active:false,archived:false,limitedKnowledge:true};rows.push(row);}if(active)row.active=true;}
fs.writeFileSync(path,JSON.stringify(rows,null,2)+'\n');console.log(active?'Spanish learning editions activated':'Spanish editions registered for preview');
