import{read,write,sourceInput}from'./english-intensive-data.mjs';
import{findSurface,wordUse}from'./english-intensive-language.mjs';
export function writeManualBranches(level,number,{title,lines,stages,grammar,phone}){
 const dir='content/editorial/en-'+level+'-v3/';if(read(dir+'edition.json').assemblySealed)throw Error('Edition sealed');
 const g=read(dir+'groups.json')[number-1],units=read(dir+'units.json'),v=read(dir+'vocabulary.json'),words=g.words.map(k=>v.find(w=>w.key===k));
 const authored=g.sources.map(n=>({source:String(n),segments:sourceInput(level,units.find(u=>u.number===n)).segments.map(s=>({id:s.id,stage:stages[n][s.id],lines:lines[n][s.id]}))})),uses=[];
 for(const branch of['r','e','s'])for(const word of words){let use;for(const u of authored){const s=u.segments.find(s=>s.id===branch),i=s.lines.findIndex(l=>findSurface(l[1],word.title));if(i>=0){use=wordUse(word,u.source,branch,s.lines,i,words);break;}}if(!use&&g.newVocabulary.includes(word.key))throw Error('Unshown '+number+'/'+branch+' '+word.title);if(use)uses.push(use);}
 for(const r of grammar){const l=authored.find(u=>u.source===String(r.source))?.segments.find(s=>s.id===r.segment)?.lines[r.line];if(!l?.[1].includes(r.surface))throw Error('Wrong grammar '+r.key+'/'+r.segment);}
 write(dir+'drafts/'+String(number).padStart(3,'0')+'.json',{title,units:authored,uses,grammar:grammar.map(r=>({...r,source:String(r.source)})),phone:{...phone,closing:['Goodbye.','До свидания.']},editorial:{protocol:'contextual-intensive-v3',manual:true}});
}
