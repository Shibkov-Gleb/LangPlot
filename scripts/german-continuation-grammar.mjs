import{readFileSync}from'node:fs';
import assert from'node:assert/strict';
export function expandGermanGrammar(guide,level){
 const details=new Map();let item;
 for(const line of readFileSync('content/editorial/german-continuation-grammar.txt','utf8').split(/\r?\n/)){
  if(!line)continue;
  if(line.startsWith('# ')){const[key,title]=line.slice(2).split('|');item={title,paragraphs:[],table:{headers:[],rows:[]},examples:[]};assert(!details.has(key));details.set(key,item);}
  else if(line.startsWith('! '))item.paragraphs.push(line.slice(2));
  else if(!item.table.headers.length)item.table.headers=line.split('|');
  else{const row=line.split('|');assert(row.length===item.table.headers.length,item.title);item.table.rows.push(row);}
 }
 assert([...details.keys()].filter(k=>k.startsWith(level+'.')).length===32);
 for(const article of guide.grammar){
  const number=/\.g(\d+)\./.exec(article.key)?.[1],detail=details.get(level+'.'+number);assert(detail,article.key);
  article.sections.push(structuredClone(detail));
 }
 return guide;
}
