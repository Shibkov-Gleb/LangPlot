import fs from 'node:fs';
const read=p=>JSON.parse(fs.readFileSync(p));
for(const level of ['a1','a2','b1']){
 const dir='content/editorial/es-'+level+'-v2/',units=read(dir+'units.json'),known={D:new Set(),F:new Set()},groups=[];
 const alt=n=>units.some(u=>u.number===n&&u.route==='F');
 const skills=(ns,r)=>[...new Set(ns.flatMap(n=>(units.find(u=>u.number===n&&u.route===r)??units.find(u=>u.number===n&&u.route==='D')).notes.map(n=>n.key)))].filter(k=>!known[r].has(k));
 const flush=ns=>{groups.push(ns);for(const r of ['D','F'])skills(ns,r).forEach(k=>known[r].add(k));};
 if(level==='a1')for(const ns of [[1,2],[3,4,5],[6,7]])flush(ns);
 let current=[];for(const u of units.filter(u=>u.route==='D'&&(level!=='a1'||u.number>7))){
  const first=units.find(v=>v.number===current[0]&&v.route==='D'),proposed=[...current,u.number];
  const tooLarge=['D','F'].some(r=>{const f=skills(proposed,r);return f.filter(k=>k.includes('.v')).length>({a1:18,a2:20,b1:20}[level])||f.filter(k=>k.includes('.g')).length>2;});
  if(current.length&&(current.length>=4||u.section!==first.section||alt(u.number)!==alt(first.number)||tooLarge||level==='b1'&&u.number>=173)){flush(current);current=[];}
  current.push(u.number);
  if(['D','F'].some(r=>skills(current,r).filter(k=>k.includes('.v')).length>=({a1:14,a2:16,b1:16}[level]))||level==='b1'&&u.number>=173){flush(current);current=[];}
 }if(current.length)flush(current);
 fs.writeFileSync(dir+'play-groups.json',JSON.stringify(groups,null,2)+'\n');console.log(level,groups.length);
}
