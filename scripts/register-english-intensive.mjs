import {read,write} from './english-intensive-data.mjs';
import assert from'node:assert/strict';import{englishReleaseIssues}from'./english-intensive-release.mjs';
const path='content/courses/editions.json',rows=read(path),active=process.argv.includes('--activate');
if(active)for(const level of['a1','a2','b1'])assert.deepEqual(englishReleaseIssues(level),[],'English '+level+' is not ready for activation');
for(const level of ['a1','a2','b1']){const e=read('content/editorial/en-'+level+'-v3/edition.json');let row=rows.find(r=>r.id===e.id);if(!row){row={language:'en',level:level.toUpperCase(),id:e.id,prefix:'en-'+level+'-v3',active:false,archived:false,limitedKnowledge:true};rows.push(row);}if(active){for(const old of rows.filter(r=>r.language==='en'&&r.level===level.toUpperCase()&&r.id!==e.id)){old.active=false;old.archived=true;}row.active=true;row.archived=false;}}
write(path,rows);console.log(active?'English intensive editions activated':'English intensive editions registered for private preview');
