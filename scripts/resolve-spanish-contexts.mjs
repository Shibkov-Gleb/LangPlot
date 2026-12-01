import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {editorialJson} from './spanish-editorial-client.mjs';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const write=(p,v)=>{fs.mkdirSync(p.slice(0,p.lastIndexOf('/')),{recursive:true});fs.writeFileSync(p,JSON.stringify(v,null,2)+'\n');};
const [shard,total]=(process.argv.find(a=>a.startsWith('--shard='))?.slice(8)??'0/1').split('/').map(Number);
const levels=process.argv.find(a=>a.startsWith('--level='))?.slice(8).split(',')??['a1','a2','b1'];
const normalize=s=>s.normalize('NFKC').toLocaleLowerCase('es');
const system=`Eres editor nativo de español y profesor de ruso. Corrige un diálogo de una novela de misterio. Devuelve SOLO JSON. Conserva los hechos y la incertidumbre del original; no inventes horarios, pistas, confesiones ni acontecimientos futuros. Es fundamental que TODAS las palabras solicitadas aparezcan DE VERDAD en frases naturales, con su significado indicado. No basta con decir que aparecen. No escribas listas de vocabulario ni frases sobre aprender palabras. Puedes modificar frases o añadir intercambios breves y coherentes dentro de la misma situación. Usa exclusivamente los ID de los interlocutores indicados. No traduzcas nombres a cirílico dentro del español. El teléfono empieza con un mensaje DEL CONTACTO hacia Nikita, nunca al revés. Su finalidad se deduce únicamente de esta escena; no puede preguntar por una actividad aún no realizada como si ya hubiera ocurrido. Las respuestas de plantilla reciben una reacción fija que termina el intercambio. Nivel A1: lenguaje elemental ya visto en la escena; A2: frases sencillas; B1: conversación clara. Traduce todo al ruso. Formato exacto: {"replace":[{"source":"ID exacto","line":0,"speaker":"ID","text":"frase completa","translation":"русский"}],"append":[{"source":"ID","speaker":"ID","text":"frase completa","translation":"русский"}],"contexts":[{"source":"ID","key":"clave exacta","surface":"subcadena exacta que sí está en una frase"}],"phone":{"contact":"ID del contacto indicado","goal":"конкретная цель по-русски","opening":"mensaje del contacto","translation":"русский","answers":[{"text":"respuesta de Nikita","translation":"русский","response":"reacción fija del contacto","responseTranslation":"русский"}],"closing":"despedida corta","closingTranslation":"русский"}}. Conserva en replace el índice original de cada frase. Incluye contexts para las palabras que faltaban o cuya frase hayas cambiado. No inventes claves.`;
for(const level of levels){
 const dir='content/editorial/es-'+level+'-v2/',units=read(dir+'units.json'),groups=read(dir+'groups.json');
 for(const[i,nums]of groups.entries())for(const route of units.some(u=>u.number===nums[0]&&u.route==='F')?['D','F']:['D']){
  if(i%total!==shard||level==='a1'&&i<5)continue;
  const file=String(i+1).padStart(3,'0')+(route==='F'?'b':'')+'.json',path=dir+'dialogue-drafts/'+file,mark=dir+'resolved/'+file;
  if(!fs.existsSync(path))continue;
  let draft=read(path);const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');if(fs.existsSync(mark)&&read(mark).hash===hash(draft))continue;
  const us=nums.map(n=>units.find(u=>u.number===n&&u.route===route)??units.find(u=>u.number===n&&u.route==='D'));
  for(const u of us){const source=String(u.number)+(u.route==='F'?'b':'');if(!draft.units.find(b=>String(b.source)===source)){const idx=us.indexOf(u);if(draft.units.length===us.length)draft.units[idx].source=source;else throw Error('Missing source '+path+'/'+source);}}
  const raw=read('content/lessons/'+us.at(-1).slug+'.json'),contact=us.flatMap(u=>u.actors).find(a=>a.id===raw.lesson.contact);
  const known=new Set();for(const prior of fs.readdirSync(dir+'dialogue-drafts').filter(f=>f.endsWith('.json')&&Number(f.slice(0,3))<=i+1))for(const b of read(dir+'dialogue-drafts/'+prior).units??[])for(const l of b.lines??[])for(const token of normalize(l.text).match(/[\p{L}]+/gu)??[])known.add(token);
  for(const name of ['nikita','orlov','ana','pilar','denis','ines','inés','mateo','lucía','lucia','paloma','esteban','vidal','bruno'])known.add(name);
  let lastIssues=[];
  for(let pass=0;pass<5;pass++){
   const issues=[],missing=[];
   for(const u of us){const source=String(u.number)+(u.route==='F'?'b':''),b=draft.units.find(b=>String(b.source)===source),actors=new Set(u.actors.map(a=>a.id));
    b.contexts=b.contexts??[];
    for(const n of u.notes.filter(n=>n.kind==='word')){
     const ctx=b.contexts.find(c=>c.key===n.key);let found=false;
     if(ctx)for(const[line,a]of b.lines.entries()){const at=normalize(a.text).indexOf(normalize(ctx.surface));if(at>=0){ctx.line=line;ctx.surface=a.text.slice(at,at+ctx.surface.length);found=true;break;}}
     if(!found){missing.push({source,key:n.key,title:n.title,meaning:n.meaning});issues.push('Falta '+source+' '+n.key+' '+n.title+' = '+n.meaning);}
    }
    for(const [line,a]of b.lines.entries()){if(!actors.has(a.speaker))issues.push('Interlocutor no permitido '+source+'/'+line+': '+a.speaker);if(!a.translation||!/[а-яё]/i.test(a.translation))issues.push('Falta traducción '+source+'/'+line);}
   }
   if(draft.phone){const texts=[draft.phone.opening,...(draft.phone.answers??[]).flatMap(a=>[a.text,a.response]),draft.phone.closing??''];if(texts.some(t=>/[а-яё]/i.test(t)))issues.push('Hay cirílico dentro de los mensajes españoles del teléfono.');const unknown=[...new Set(texts.flatMap(t=>normalize(t).match(/[\p{L}]+/gu)??[]).filter(t=>!known.has(t)))];if(level==='a1'&&unknown.length)issues.push('Estas palabras del teléfono no han aparecido todavía: '+unknown.join(', ')+'. Usa frases ya vistas en el diálogo.');if(contact?.name){const name=contact.name.split(' ')[0];if(normalize(draft.phone.opening).startsWith('hola, '+normalize(name)))issues.push('El contacto se está saludando a sí mismo. El mensaje sale DEL contacto hacia Nikita.');}}
   if(pass===0||issues.length){
    const output=await editorialJson(system,{level:level.toUpperCase(),task:'Repara TODAS las faltas indicadas. Los contexts deben coincidir con frases efectivamente presentes. El teléfono es del contacto indicado hacia Nikita. NO está permitido añadir una hora de encuentro ni un hecho nuevo.',contact,issues,missing,previousFailure:lastIssues,units:us.map(u=>({source:String(u.number)+(u.route==='F'?'b':''),stage:u.block.stage,original:u.block.dialogue,artifact:u.block.artifact,confirmedAnswer:u.block.answer,actors:u.actors,requiredWords:u.notes.filter(n=>n.kind==='word')})),draft},6500);
    for(const p of output.replace??[]){const b=draft.units.find(b=>String(b.source)===String(p.source));if(b?.lines[p.line])b.lines[p.line]={...b.lines[p.line],speaker:p.speaker,text:p.text,translation:p.translation};}
    for(const p of output.append??[]){const b=draft.units.find(b=>String(b.source)===String(p.source));if(b)b.lines.push({speaker:p.speaker,text:p.text,translation:p.translation});}
    for(const c of output.contexts??[]){const b=draft.units.find(b=>String(b.source)===String(c.source));if(b){b.contexts=b.contexts.filter(p=>p.key!==c.key);b.contexts.push({key:c.key,surface:c.surface,line:0});}}
    if(output.phone)draft.phone=output.phone;
    write(path,draft);lastIssues=issues;continue;
   }
   write(path,draft);write(mark,{hash:hash(draft),checkedAt:new Date().toISOString()});console.log(level,'resolved',i+1,route);break;
  }
 }
}
