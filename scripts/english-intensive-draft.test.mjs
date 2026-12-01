import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import {acceptedDraft}from'./english-intensive-draft.mjs';
test('rough output cannot silently enter the course',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'langplot-editorial-')).replaceAll('\\','/')+'/';
 try{fs.mkdirSync(dir+'drafts');fs.mkdirSync(dir+'polished');const put=(folder,d)=>fs.writeFileSync(dir+folder+'/001.json',JSON.stringify(d));
 put('drafts',{editorial:{revision:6}});assert.throws(()=>acceptedDraft(dir,'001'),/Missing accepted/);
 put('polished',{title:'Reviewed',editorial:{revision:7,reviewed:true}});assert.throws(()=>acceptedDraft(dir,'001'),/editorial acceptance/);
 put('polished',{title:'Reviewed',editorial:{revision:7,reviewed:true,editorReviewed:true}});assert.equal(acceptedDraft(dir,'001').title,'Reviewed');
 assert.throws(()=>acceptedDraft(dir,'001',{sealed:true}),/Missing accepted/);
 put('drafts',{title:'Human',editorial:{manual:true}});assert.equal(acceptedDraft(dir,'001').title,'Human');
 put('drafts',{title:'Assembled',editorial:{revision:7,reviewed:true,editorReviewed:true}});assert.equal(acceptedDraft(dir,'001',{sealed:true}).title,'Assembled');
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
