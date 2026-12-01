import fs from'node:fs';import assert from'node:assert/strict';import{hash,read,write,root}from'./assessment-data.mjs';
const release=read('content/editorial/final-assessments-20261125/release.json');assert.equal(release.status,'published');
const originals={writeFileSync:fs.writeFileSync,copyFileSync:fs.copyFileSync},writes=[],protectedFiles=read(root+'protected.json');
// A verification rebuild may read all source material but must never overwrite it.
fs.writeFileSync=(file,data,...args)=>{const name=String(file).replaceAll('\\','/'),bytes=Buffer.isBuffer(data)?data:Buffer.from(data);if(name.startsWith('content/lessons/')||name in protectedFiles){assert(fs.existsSync(file),'Unexpected new protected file '+name);assert.equal(hash(fs.readFileSync(file,'utf8')),hash(bytes.toString('utf8')),'Rebuild differs: '+name);}writes.push(name);};
fs.copyFileSync=()=>{throw Error('Unexpected copy during verification rebuild');};
try{await import('./build-english-intensive.mjs');await import('./build-spanish-learning-editions.mjs');}finally{fs.writeFileSync=originals.writeFileSync;fs.copyFileSync=originals.copyFileSync;}
const lessons=new Set(writes.filter(p=>p.startsWith('content/lessons/')));assert.equal(lessons.size,525);for(const[file,digest]of Object.entries(protectedFiles))assert.equal(hash(fs.readFileSync(file,'utf8')),digest);
write(root+'rebuild-report.json',{lessons:lessons.size,programmeAndOverlayReproducible:true,allWritesSuppressed:true,protectedFiles:Object.keys(protectedFiles).length});console.log('Reproduced all 525 packages without writing course content.');
