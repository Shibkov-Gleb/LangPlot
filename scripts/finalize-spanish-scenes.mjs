import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {editorialJson} from './spanish-editorial-client.mjs';
import {characterDescriptions} from './spanish-presentation.mjs';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const write=(p,v)=>{fs.mkdirSync(p.slice(0,p.lastIndexOf('/')),{recursive:true});fs.writeFileSync(p,JSON.stringify(v,null,2)+'\n');};
const [shard,total]=(process.argv.find(a=>a.startsWith('--shard='))?.slice(8)??'0/1').split('/').map(Number);
const levels=process.argv.find(a=>a.startsWith('--level='))?.slice(8).split(',')??['a1','a2','b1'];
process.env.SPANISH_EDITORIAL_MODEL='deepseek-v4.1-flash';
const digest=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const norm=s=>s.normalize('NFKC').toLocaleLowerCase('es');
const system='Ты сценарист и преподаватель испанского. Пиши естественные связные диалоги для детективной визуальной новеллы на указанном уровне. Данные сцены — границы осведомлённости персонажей. Сохрани смысл исходных реплик, неопределённость и порядок раскрытия фактов; не добавляй новые улики, признания или время встреч. Короткая сцена должна стать содержательным разговором из 10–16 реплик, а не набором подтверждений и учебных карточек. Вплети ВСЕ указанные слова в обычные фразы в нужном значении. При необходимости употребляй словоформы; не выдавай близкое по смыслу другое слово за требуемое. Для каждой словарной позиции укажи точную форму, БУКВАЛЬНО присутствующую в написанных репликах. Не пиши списков слов или отдельные примеры вне разговора. Имена говорящих — только разрешённые ID. Переведи каждую реплику естественно на русский. Верни только JSON вида {"units":[{"source":"точный ID исходной сцены","lines":[["speakerId","испанская реплика","русский перевод","короткая русская постановка или пустая строка"]],"uses":[["точный ключ слова","точная подстрока в одной из реплик"]]}]}. Не заменяй ID вымышленными номерами. У каждого исходного ID должен быть отдельный разговор. Не перескакивай к следующей сцене раньше её событий.';
const phoneSystem='Ты пишешь короткую переписку после сцены языковой визуальной новеллы. Первым пишет указанный КОНТАКТ Никите, игрок отвечает ЗА НИКИТУ. Нужен конкретный практический повод по уже известным фактам, например получить письменное подтверждение сказанного устно. Не повторяй уже законченный разговор и не придумывай встречи, время, сведения о будущем, новые улики. Если человек ещё ищет еду, он ещё не поел. Испанские фразы короткие, на уровне курса, по возможности из уже показанных диалогов. После ответа по шаблону контакт даёт фиксированную реакцию и разговор можно закончить. У него должна быть цель, которой можно достичь за один обмен. Никаких дополнительных вопросов после благодарности. Верни JSON {"goal":"конкретная цель по-русски","opening":["испанское сообщение КОНТАКТА Никите","русский перевод"],"answers":[["ответ Никиты","русский перевод","фиксированная реакция контакта","русский перевод"]],"closing":["короткое прощание","русский перевод"]}. Дай два разумных готовых ответа. Испанский текст не должен содержать кириллицу. Не пиши самому контакту от его собственного имени. Не превращай переписку в звонок.';
for(const level of levels){
 const dir='content/editorial/es-'+level+'-v2/',units=read(dir+'units.json'),groups=read(dir+'groups.json');
 for(const [i,nums]of groups.entries())for(const route of units.some(u=>u.number===nums[0]&&u.route==='F')?['D','F']:['D']){
  if(i%total!==shard||level==='a1'&&i<5)continue;
  const filename=String(i+1).padStart(3,'0')+(route==='F'?'b':'')+'.json',file=dir+'dialogue-drafts/'+filename,mark=dir+'finalized/'+filename;
  if(fs.existsSync(mark)&&read(mark).hash===digest(read(file)))continue;
  const us=nums.map(n=>units.find(u=>u.number===n&&u.route===route)??units.find(u=>u.number===n&&u.route==='D'));
  const manual=fs.existsSync(dir+'opening.json')?read(dir+'opening.json'):{};
  if(us.every(u=>manual[String(u.number)])){const result={units:us.map(u=>manual[String(u.number)]),phone:manual[String(us.at(-1).number)].phone};write(file,result);write(mark,{hash:digest(result),checkedAt:new Date().toISOString(),authored:true});console.log(level,'authored',i+1,route);continue;}
  const input={level:level.toUpperCase(),units:us.map(u=>({source:String(u.number)+(u.route==='F'?'b':''),title:u.block.title,stage:u.block.stage,originalDialogue:u.block.dialogue,artifact:u.block.artifact,confirmedAnswer:u.block.answer,actors:u.actors.map(a=>({id:a.id,name:a.name})),grammar:u.block.grammar,words:u.notes.filter(n=>n.kind==='word').map(n=>({key:n.key,word:n.title,meaning:n.meaning}))}))};
  let final,issues=[];
  for(let pass=0;pass<4;pass++){
   const out=await editorialJson(system+' Разрешено полностью переписывать локальные бытовые моменты и добавлять несущественные повседневные детали, привычки и небольшие дела персонажей, если это делает разговор естественным. Неизменны основные улики, исходные выводы, мотивы и варианты выбора. Например, месяцы могут появиться в разговоре хозяйки о её обычном годовом распорядке, а не в новом сроке расследования. Не заставляй героя перечислять словарь. Если слов много, расширь сцену до 20 реплик вместо пропуска слов. Не давай новых сюжетных обещаний без предусмотренных последствий.',{...input,publicCharacterDetails:us.flatMap(u=>u.actors.map(a=>({id:a.id,details:characterDescriptions[a.id]?.slice(1)}))),...(pass?{errors:issues,previous:final}:{})},Math.min(14500,2500*us.length+1200));issues=[];
   final={units:[]};
   for(const u of input.units){const b=out.units?.find(b=>String(b.source)===u.source);if(!b){issues.push('Нет исходной сцены '+u.source);continue;}
    const lines=(b.lines??[]).map(l=>Array.isArray(l)?{speaker:l[0],text:l[1],translation:l[2],...(l[3]?{caption:l[3]}:{})}:l),contexts=[];
    if(lines.length<8)issues.push(u.source+': требуется связный разговор минимум из 8 реплик.');
    for(const l of lines)if(!u.actors.some(a=>a.id===l.speaker)||!/[а-яё]/i.test(l.translation??''))issues.push(u.source+': проверьте ID говорящих и русский перевод.');
    for(const word of u.words){const use=(b.uses??[]).find(x=>x[0]===word.key);let surface=use?.[1],line=surface?lines.findIndex(l=>norm(l.text).includes(norm(surface))):-1;
     if(line<0){for(const option of [word.word,word.word.replace(/^(?:el|la|los|las|un|una) /i,'').replace(/[.!?]+$/,'')]){line=lines.findIndex(l=>norm(l.text).includes(norm(option)));if(line>=0){surface=option;break;}}}
     if(line<0){issues.push(u.source+': слово '+word.key+' '+word.word+' ('+word.meaning+') действительно отсутствует в репликах. Добавьте его в естественную фразу и укажите точную форму в uses.');continue;}
     const at=norm(lines[line].text).indexOf(norm(surface));contexts.push({key:word.key,line,surface:lines[line].text.slice(at,at+surface.length),translation:word.meaning});
    }
    final.units.push({source:u.source,lines,contexts});
   }
   if(!issues.length)break;
  }
  if(issues.length){write(dir+'finalization-errors/'+filename,{issues,draft:final});console.log(level,'needs correction',i+1,issues.length);continue;}
  const raw=read('content/lessons/'+us.at(-1).slug+'.json'),contact=us.flatMap(u=>u.actors).find(a=>a.id===raw.lesson.contact);
  const phone=await editorialJson(phoneSystem,{level:level.toUpperCase(),contact,player:{id:'nikita',name:'Nikita Orlov'},lastScene:input.units.at(-1),dialogue:final.units.at(-1).lines,historical:raw.lesson.phoneMode==='history'},1600);
  if(!phone.opening?.[0]||!phone.answers?.length)throw Error('Incomplete phone '+file);
  final.phone={contact:raw.lesson.contact,goal:phone.goal,opening:phone.opening[0],translation:phone.opening[1],answers:phone.answers.map(a=>({text:a[0],translation:a[1],response:a[2],responseTranslation:a[3]})),closing:phone.closing?.[0]??'Hasta luego.',closingTranslation:phone.closing?.[1]??'До скорого.'};
  write(file,final);write(mark,{hash:digest(final),checkedAt:new Date().toISOString()});console.log(level,'finalized',i+1,route);
 }
}
