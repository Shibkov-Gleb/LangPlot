import assert from'node:assert/strict';
export function applyEditorialEdits(script,patch){
 const result=structuredClone(script),groups=new Map();
 for(const edit of patch.edits??[]){assert(typeof edit.source==='string'&&typeof edit.id==='string');assert(Number.isInteger(edit.index)&&Number.isInteger(edit.deleteCount)&&edit.deleteCount>=0);assert(Array.isArray(edit.lines));const key=edit.source+'\0'+edit.id;const list=groups.get(key)??[];list.push(edit);groups.set(key,list);}
 for(const edits of groups.values()){
  const p=result.parts.find(p=>String(p.source)===edits[0].source&&p.id===edits[0].id);assert(p,'Unknown editorial part');let next=p.lines.length+1;
  for(const e of edits.sort((a,b)=>b.index-a.index)){assert(e.index>=0&&e.index+e.deleteCount<=p.lines.length&&e.index+e.deleteCount<=next,'Overlapping or invalid edits');assert(e.lines.every(l=>Array.isArray(l)&&l.length===4&&l.every(x=>typeof x==='string')),'Malformed edited line');p.lines.splice(e.index,e.deleteCount,...e.lines);next=e.index;}
 }
 if(patch.grammar)result.grammar=patch.grammar;if(patch.phone)result.phone=patch.phone;
 if(patch.title)result.title=patch.title;
 for(const s of patch.stages??[]){const part=result.parts.find(p=>String(p.source)===s.source&&p.id===s.id);assert(part);part.stage=s.stage;}
 return result;
}
