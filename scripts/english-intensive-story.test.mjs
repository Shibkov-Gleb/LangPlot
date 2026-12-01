import test from'node:test';import assert from'node:assert/strict';import{read}from'./english-intensive-data.mjs';
test('rewritten A2 clues cite the actual statements, not old line numbers',()=>{
 const atlas=read('content/courses/en-a2-v3-story.json');
 for(const d of atlas.discoveries)for(const s of d.sources){const p=read('content/lessons/'+s.packageId.split('.').at(-1)+'.json');assert.equal(p.scenes.find(x=>x.id===s.sceneId)?.text,s.text);}
 const proof=id=>atlas.discoveries.find(d=>d.id===id).sources.map(s=>s.text).join(' ');
 assert.match(proof('shop-sale'),/selling the workshop/);assert.match(proof('shop-sale'),/needed help/);
 assert.match(proof('punch-is-boarding'),/getting on/);assert.match(proof('punch-is-boarding'),/getting off/);assert.match(proof('punch-is-boarding'),/cannot tell us where someone got off/);
 assert.match(proof('clock-offset'),/clock on the wall is fast/);assert.match(proof('clock-offset'),/Six ten/);
 assert.match(proof('glove-label'),/It says K/);assert.match(proof('uncle-heard'),/heard someone on that bus/);
});
