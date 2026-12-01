import fs from'node:fs';import assert from'node:assert/strict';
const p='scripts/build-english-intensive.mjs';let text=fs.readFileSync(p,'utf8');
for(const[a,b]of[
 ['if(seg?.stage)s.text=seg.stage','if(seg?.stage)s.text=cleanStage(seg.stage)'],
 ["' · интенсивная редакция · урок '","' · урок '"],
 ["draft.units.map(u=>u.segments[0].stage).join","draft.units.map(u=>cleanStage(u.segments[0].stage)).join"],
 ['grammar-read|reading-\\d+','grammar-read|reading-\\d+|document-\\d+']
]){if(text.includes(a))text=text.replaceAll(a,b);else assert(text.includes(b),'Missing compiler location '+a);}
fs.writeFileSync(p,text);console.log('Removed inherited model documents and stage instructions from the player.');
