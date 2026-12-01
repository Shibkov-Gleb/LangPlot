import test from'node:test';import assert from'node:assert/strict';import{applyEditorialEdits}from'./english-intensive-edits.mjs';
test('editorial patches use original indices without changing untouched dialogue',()=>{
 const row=n=>['lev',String(n),'перевод',''],s={parts:[{source:'1',id:'main',lines:[row(0),row(1),row(2),row(3)]}]};
 const d=applyEditorialEdits(s,{edits:[{source:'1',id:'main',index:1,deleteCount:1,lines:[row('one')]},{source:'1',id:'main',index:3,deleteCount:0,lines:[row('before three')]}]});
 assert.deepEqual(d.parts[0].lines.map(l=>l[1]),['0','one','2','before three','3']);assert.equal(s.parts[0].lines[1][1],'1');
 assert.throws(()=>applyEditorialEdits(s,{edits:[{source:'1',id:'main',index:3,deleteCount:2,lines:[]}]}),/invalid/);
});
