import fs from 'node:fs';
const read=p=>JSON.parse(fs.readFileSync(p)),loaded=new Map();
function course(level){if(loaded.has(level))return loaded.get(level);const dir='content/editorial/es-'+level+'-v2/',all=read(dir+'scene-overrides.json'),drafts=fs.readdirSync(dir+'dialogue-drafts').flatMap(f=>read(dir+'dialogue-drafts/'+f).units);const c={dir,all,drafts};loaded.set(level,c);return c;}
function unit(level,source){const c=course(level);return c.all[source]??(c.all[source]=structuredClone(c.drafts.find(u=>u.source===source)));}
function remap(b,key,surface){const re=new RegExp('(?<![\\p{L}])'+surface.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?![\\p{L}])','iu'),line=b.lines.findIndex(l=>re.test(l.text));if(line<0)throw Error(key+' missing '+surface);const old=b.contexts.find(c=>c.key===key);if(!old)throw Error('Unknown '+key);b.contexts=b.contexts.filter(c=>c.key!==key);b.contexts.push({...old,line,surface:re.exec(b.lines[line].text)[0]});}
function reindex(b,oldLines){b.contexts=b.contexts.flatMap(c=>{const old=oldLines[c.line];let line=b.lines.indexOf(old);if(line<0)line=b.lines.findIndex(l=>l.speaker===old?.speaker&&l.text===old?.text);return line<0?[]:[{...c,line}];});}
// Translate journal headings as spoken Spanish; Russian remains the UI language.
const titles={'Магазин у рынка':'La tienda del mercado','Подмена в коробке':'El cambio en la caja','Я понял иначе':'Lo entendí de otra manera','Важное в дипломе':'Lo importante del diploma','Вещь и руки':'El objeto y las manos'};
for(const [level,source]of [['a1','100'],['b1','28'],['b1','166']])for(const l of unit(level,source).lines)for(const[a,b]of Object.entries(titles))l.text=l.text.replaceAll(a,b);
const mixed={
 'Eso también me afectó. Я тогда не знал всех деталей.':'Eso también me afectó. Entonces no conocía todos los detalles.',
 'Bien. Я ценю, что ты говоришь прямо. Но если снова появятся скрытые условия, скажи сразу.':'Bien. Valoro que hables claro. Pero, si vuelven a aparecer condiciones ocultas, dímelo enseguida.',
 'Обещаю. Больше никаких необъяснённых условий.':'Lo prometo. No habrá más condiciones sin explicar.',
 'Я подтверждаю: он стал осторожнее. Но отвечать за него я не буду.':'Confirmo que se ha vuelto más prudente. Pero no voy a responder por él.',
 'Yo dije que podía organizar una revisión. Только осмотр доступного участка, не больше.':'Yo dije que podía organizar una revisión. Solo la revisión de la parte accesible, nada más.',
 'No es lo mismo que aceptar toda la expedición. Ты расширил её слова.':'No es lo mismo que aceptar toda la expedición. Has ampliado sus palabras.',
 'Mi cualificación no cambia lo que dije. И моя habilidad comunicativa тоже.':'Mi cualificación no cambia lo que dije. Y mi habilidad comunicativa tampoco.',
 'Она не брала на себя ответственность за всю экспедицию. Это puesto de responsabilidad, но не её.':'Ella no asumió la responsabilidad de toda la expedición. Es un puesto de responsabilidad, pero no el suyo.',
 'Entiendo. Значит, я неправильно передал.':'Entiendo. Entonces lo transmití mal.',
 'Gracias por preguntármelo. Лучше уточнить сейчас, чем потом.':'Gracias por preguntármelo. Es mejor aclararlo ahora que después.',
 'Я просто хотел, чтобы всё было точно. Las prácticas me enseñaron проверять каждую деталь.':'Solo quería que todo fuera exacto. Las prácticas me enseñaron a comprobar cada detalle.',
 'Согласен. Больше не буду расширять твои слова, Палома.':'De acuerdo. No volveré a ampliar tus palabras, Paloma.',
 'Хорошо. Тогда продолжим с тем, что действительно согласовано.':'Bien. Entonces seguimos con lo que realmente está acordado.',
};
for(const source of ['35','36'])for(const l of unit('b1',source).lines)if(mixed[l.text])l.text=mixed[l.text];
for(const l of unit('a1','29').lines)if(l.text==='Significa «моя семья».'){l.text='Habla de la familia.';l.translation='Здесь говорится о семье.';l.caption='Никита узнаёт выражение «моя семья».';}
{
 const b=unit('a1','76'),i=b.lines.findIndex(l=>l.text==='Mi lápiz está aquí, pero falta la goma.');b.lines[i].text='Mi lápiz está aquí. La goma también. Mi profesor siempre dice: «Pregunta otra vez».';b.lines[i].translation='Мой карандаш здесь. Ластик тоже. Мой преподаватель всегда говорит: «Спроси ещё раз».';remap(b,'es.a1.v23.01','profesor');
}
{
 const b=unit('a2','82'),old=[...b.lines],out=[];
 // Repeated request/answer blocks were an editorial defect, not a new event.
 for(let i=0;i<b.lines.length;){let duplicate=0;for(let size=4;size>=2&&!duplicate;size--)if(i+size<=b.lines.length){const block=b.lines.slice(i,i+size).map(l=>l.speaker+'\0'+l.text).join('\n');for(let j=0;j+size<=out.length;j++)if(out.slice(j,j+size).map(l=>l.speaker+'\0'+l.text).join('\n')===block){duplicate=size;break;}}if(duplicate)i+=duplicate;else out.push(b.lines[i++]);}
 b.lines=out;reindex(b,old);let i=b.lines.findIndex(l=>l.text.includes('revisa que no falte ningún dato'));b.lines[i].text='Para comparar las fichas hay que responder a la misma pregunta en las dos.';b.lines[i].translation='Чтобы сравнить карточки, нужно в обеих ответить на один и тот же вопрос.';
 if(b.lines[i+1]?.speaker==='nikita'){b.lines[i+1].text='Empiezo por el peso. Si falta en una ficha, lo marco.';b.lines[i+1].translation='Начну с веса. Если в одной карточке он не указан, я это отмечу.';}
 remap(b,'es.a2.v21.19','responder');
}
{
 const b=unit('a2','136'),old=[...b.lines];b.lines=b.lines.slice(0,13);b.lines.push({speaker:'denis',text:'Esto no es una prueba. Es una invitación a compartir algo normal.',translation:'Это не доказательство. Это приглашение поделиться чем-то обычным.'},{speaker:'nikita',text:'Entonces puedo aceptar la invitación sin escribir un informe.',translation:'Значит, я могу принять приглашение и не писать отчёт.'},{speaker:'ines',text:'Y en esta foto no tenemos que demostrar nada.',translation:'И на этой фотографии нам не нужно ничего доказывать.'},{speaker:'nikita',text:'Así me gusta.',translation:'Вот так мне нравится.'});reindex(b,old);const note=read(course('a2').dir+'units.json').find(u=>u.number===136).notes.find(n=>n.key==='es.a2.v35.19');b.contexts.push({key:note.key,line:b.lines.length-3,surface:'aceptar la invitación',translation:note.meaning});
}
{
 const b=unit('b1','41'),old=[...b.lines];b.lines=b.lines.slice(0,17);b.lines.push(
 {speaker:'nikita',text:'Cuando trabajo por cuenta propia, decido cuándo parar. Aquí me cuesta.',translation:'Когда работаю на себя, я сам решаю, когда остановиться. Здесь мне трудно.'},
 {speaker:'nikita',text:'Puedo dejar un trabajo, pero no quiero dejaros solos aquí.',translation:'Я могу отказаться от работы, но не хочу оставлять вас здесь одних.'},
 {speaker:'ines',text:'Aquí nadie ha hablado de despedir a nadie. Estamos organizando tareas, no echando a personas.',translation:'Здесь никто не говорил, что кого-то нужно уволить. Мы распределяем задачи, а не прогоняем людей.'},
 {speaker:'nikita',text:'En Rusia decía cada mañana: «Me encargo de atender a los clientes». Y al final intentaba hacerlo todo.',translation:'В России я каждое утро говорил: «Я занимаюсь обслуживанием клиентов». А в итоге пытался делать всё.'},
 {speaker:'paloma',text:'Pues aquí contamos lo que puede hacer cada uno. Solo llevamos dos días de preparación.',translation:'А здесь мы учитываем, что может сделать каждый. Мы готовимся всего два дня.'});reindex(b,old);
 const notes=read(course('b1').dir+'units.json').find(u=>u.number===41).notes;
 for(const [key,surface]of [['es.b1.v10.21','trabajo por cuenta propia'],['es.b1.v10.23','despedir'],['es.b1.v10.24','dejar un trabajo'],['es.b1.v10.25','Me encargo de atender a los clientes']]){const line=b.lines.findIndex(l=>l.text.includes(surface));b.contexts.push({key,line,surface,translation:notes.find(n=>n.key===key).meaning});}
}
{
 const b=unit('b1','69'),i=b.lines.findIndex(l=>l.speaker==='denis'&&l.text.includes('aumentar la energía'));b.lines[i].text='No te he preparado esto para adelgazar ni para engordar. Quiero que cenemos sin manchar el mapa.';b.lines[i].translation='Я приготовил это не для того, чтобы худеть или полнеть. Я хочу, чтобы мы поужинали, не залив карту.';remap(b,'es.b1.v17.23','adelgazar');remap(b,'es.b1.v17.24','engordar');
}
{
 const b=unit('b1','109b');remap(b,'es.b1.v27.20','inscribirme en');const i=b.lines.findIndex(l=>l.speaker==='ines'&&l.text.includes('manos torpes'));b.lines[i].text='Pintar sin un encargo me ayuda a desconectar. Yo también empecé con manos torpes.';b.lines[i].translation='Рисование без заказа помогает мне отвлечься. Я тоже начинала с неловких рук.';remap(b,'es.b1.v27.25','me ayuda a desconectar');
}
{
 const b=unit('b1','157'),i=b.lines.findIndex(l=>l.text.includes('¿Dónde está mi bolígrafo?'));b.lines[i].text='Necesito organizarme. Voy a separar las tareas pendientes de lo que ya hemos comprobado.';b.lines[i].translation='Мне нужно организоваться. Я отделю незаконченные дела от того, что мы уже проверили.';b.lines[i+1].text='Toma mi bolígrafo. Empecemos por las tareas pendientes.';b.lines[i+1].translation='Возьми мою ручку. Начнём с незавершённых дел.';b.lines[i+2].text='Ya no parece una lista sin fin.';b.lines[i+2].translation='Это уже не похоже на бесконечный список.';b.lines[i+3].text='Las tareas pueden terminar. Los recuerdos no van a volver solo por terminar la lista.';b.lines[i+3].translation='Дела можно закончить. Но воспоминания не вернутся только от того, что мы закончим список.';remap(b,'es.b1.v39.21','organizarme');
}
{
 const b=unit('b1','54');remap(b,'es.b1.v14.01','apariencia');remap(b,'es.b1.v14.02','aspecto');
}
for(const [level,source,text,translation,caption]of [
 ['a1','137','Mensaje: «No vengas».','Сообщение: «Не приходи».','«Не приходи» — прямой перевод сообщения.'],
 ['a2','159','Vas a morir. / Cierre del origen.','Ты погибнешь. / Закрытие источника.','Надпись предупреждает о гибели при закрытии источника.']
])unit(level,source).artifact={text,translation,caption};
for(const c of loaded.values())fs.writeFileSync(c.dir+'scene-overrides.json',JSON.stringify(c.all,null,2)+'\n');
console.log('Localized speech and repaired exact vocabulary bindings');
