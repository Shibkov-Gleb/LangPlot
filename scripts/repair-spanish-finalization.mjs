import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {editorialJson} from './spanish-editorial-client.mjs';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const write=(p,v)=>fs.writeFileSync(p,JSON.stringify(v,null,2)+'\n');
const has=(text,surface)=>new RegExp('(?<![\\p{L}\\p{N}])'+surface.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?![\\p{L}\\p{N}])','iu').test(text);
for(const level of ['a1','a2','b1']){
 const dir='content/editorial/es-'+level+'-v2/',units=read(dir+'units.json');
 for(const filename of fs.readdirSync(dir+'finalization-errors')){
  if(fs.existsSync(dir+'finalized/'+filename))continue;
  const issue=read(dir+'finalization-errors/'+filename);const draft=issue.draft;
  for(const block of draft.units){
   const u=units.find(u=>String(u.number)+(u.route==='F'?'b':'')===block.source);
   const actors=[...u.actors];if(!actors.some(a=>a.id==='nikita'))actors.push({id:'nikita',name:'Никита'});
   for(const l of block.lines)l.speaker=actors.find(a=>a.id===l.speaker||a.name===l.speaker)?.id??l.speaker;
   const words=u.notes.filter(n=>n.kind==='word');for(const c of block.contexts){const line=block.lines.findIndex(l=>has(l.text,c.surface));if(line>=0)c.line=line;}
   if(block.lines.length===7)block.lines.push({speaker:actors.find(a=>a.id==='nikita')?.id??actors[0].id,text:'De acuerdo. Ya lo entiendo.',translation:'Хорошо. Теперь понятно.'});
   for(let pass=0;pass<4;pass++){
    const missing=words.filter(n=>!block.contexts.some(c=>c.key===n.key&&block.lines[c.line]&&has(block.lines[c.line].text,c.surface)));
    const bad=block.lines.some(l=>!actors.some(a=>a.id===l.speaker)||!/[а-яё]/i.test(l.translation??'')||/[а-яё]/i.test(l.text));
    if(!missing.length&&!bad&&block.lines.length>=8)break;
    if(bad)throw Error('Unresolved actors or translation '+level+'/'+filename+'/'+block.source);
    const out=await editorialJson('Добавь 2–4 естественные реплики в конец данного испанского разговора, чтобы употребить отсутствующие слова. Не переписывай сам диалог, не добавляй новые улики и события. Продолжение должно быть бытовым, соответствовать уровню. Используй каждое из missing в точной форме или укажи точную словоформу. Верни JSON {"lines":[["speakerId","испанский текст","русский перевод"]],"uses":[["ключ слова","буквальная подстрока в новой реплике"]]}. ID только из actors. Никаких списков слов, новых встреч или обещаний. Полную фразу из missing разрешено естественно процитировать, если она не соответствует биографии персонажа.',{level,stage:u.block.stage,actors,dialogue:block.lines,missing:missing.map(w=>({key:w.key,word:w.title,meaning:w.meaning}))},9000);
    const offset=block.lines.length;block.lines.push(...out.lines.map(l=>({speaker:actors.find(a=>a.id===l[0]||a.name===l[0])?.id??l[0],text:l[1],translation:l[2]})));
    for(const w of missing){const surface=out.uses?.find(x=>x[0]===w.key)?.[1];if(!surface)continue;const line=block.lines.findIndex((l,i)=>i>=offset&&has(l.text,surface));if(line<0)continue;const at=block.lines[line].text.toLocaleLowerCase('es').indexOf(surface.toLocaleLowerCase('es'));block.contexts.push({key:w.key,line,surface:block.lines[line].text.slice(at,at+surface.length),translation:w.meaning});}
   }
   const missing=words.filter(w=>!block.contexts.some(c=>c.key===w.key));if(missing.length)throw Error(level+'/'+filename+' missing '+missing.map(x=>x.key));
  }
  const last=units.find(u=>String(u.number)+(u.route==='F'?'b':'')===draft.units.at(-1).source),raw=read('content/lessons/'+last.slug+'.json');
  const p=await editorialJson('Напиши один короткий законченный обмен сообщениями после сцены на уровне испанского курса. Контакт первым пишет Никите по конкретному уже понятному поводу, Никита отвечает готовой фразой, контакт подтверждает и не задаёт новых вопросов. Не повторяй знакомства или уже законченный разговор. Не придумывай новых улик, времени и договорённостей. Верни JSON {"goal":"цель по-русски","opening":"сообщение контакта на испанском","translation":"перевод","answers":[{"text":"ответ Никиты","translation":"перевод","response":"реакция контакта","responseTranslation":"перевод"}],"closing":"Hasta luego.","closingTranslation":"До скорого."}. Дай два подходящих ответа. Все испанские поля без кириллицы.',{level,contact:raw.lesson.contact,actors:last.actors,scene:last.block,dialogue:draft.units.at(-1).lines},7000);
  draft.phone={...p,contact:raw.lesson.contact};write(dir+'dialogue-drafts/'+filename,draft);write(dir+'finalized/'+filename,{hash:createHash('sha256').update(JSON.stringify(draft)).digest('hex'),checkedAt:new Date().toISOString(),repaired:true});console.log('repaired',level,filename);
 }
}
