import fs from'node:fs';
const path='scripts/build-english-intensive.mjs';let s=fs.readFileSync(path,'utf8');
const needle="if(level==='a2'&&g.number===1)lesson.phoneContext=lesson.phoneFlow.goal;";
if(!s.includes("level==='b1')for(const scene of scenes)"))s=s.replace(needle,"if(level==='b1')for(const scene of scenes)for(const choice of scene.choices){const flag=choice.condition?.flag;if(flag?.startsWith('a2.')&&!lesson.carryFlags.includes(flag))lesson.carryFlags.push(flag);}\n  "+needle);
fs.writeFileSync(path,s);
