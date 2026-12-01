import fs from 'node:fs';
const read=p=>JSON.parse(fs.readFileSync(p));
function save(level,source,lines,surfaces){const dir='content/editorial/es-'+level+'-v2/',u=read(dir+'units.json').find(u=>String(u.number)+(u.route==='F'?'b':'')===source),file=dir+'scene-overrides.json',all=fs.existsSync(file)?read(file):{},words=u.notes.filter(n=>n.kind==='word');const contexts=words.map((w,i)=>{const text=surfaces[i],re=new RegExp('(?<![\\p{L}])'+text+'(?![\\p{L}])','iu'),line=lines.findIndex(l=>re.test(l.text));if(line<0)throw Error(source+'/'+w.key);return{key:w.key,line,surface:re.exec(lines[line].text)[0],translation:w.meaning};});all[source]={source,lines,contexts};fs.writeFileSync(file,JSON.stringify(all,null,2)+'\n');}
save('a2','70',[
 ['nikita','Mateo, ¿estás bien? Hoy pareces muy cansado.','Матео, ты в порядке? Сегодня ты выглядишь очень уставшим.'],
 ['mateo','Estoy cansado de trabajar. Pero no me gusta cancelar una salida.','Я устал работать. Но я не люблю отменять выход.'],
 ['nikita','No te estoy llamando débil. Hablo de cómo estás hoy.','Я не называю тебя слабым. Я говорю о том, как ты чувствуешь себя сегодня.'],
 ['mateo','Me duele la cabeza. Tengo tos desde ayer.','У меня болит голова. Я кашляю со вчерашнего дня.'],
 ['ines','¿Y por eso querías seguir trabajando?','И ты всё равно хотел продолжать работать?'],
 ['mateo','Hoy me siento mejor. Ayer estaba peor.','Сегодня мне лучше. Вчера было хуже.'],
 ['nikita','Sentirse mejor no significa estar listo para trabajar.','Почувствовать себя лучше не значит быть готовым к работе.'],
 ['mateo','Siempre intento estar en forma. Es parte de mi trabajo.','Я всегда стараюсь быть в форме. Это часть моей работы.'],
 ['ines','Y descansar también puede ser parte de tu trabajo.','И отдых тоже может быть частью твоей работы.'],
 ['mateo','No quiero que penséis que no puedo hacerlo.','Я не хочу, чтобы вы думали, что я не умею этого делать.'],
 ['nikita','Sabemos que puedes. Eso no cambia cómo te encuentras hoy.','Мы знаем, что ты умеешь. Это не меняет твоего сегодняшнего самочувствия.'],
 ['mateo','De acuerdo. Hoy descanso. No tengo que demostrar nada en el agua.','Хорошо. Сегодня я отдыхаю. Мне не нужно ничего доказывать в воде.'],
 ['ines','¿Necesitas algo antes de que salgamos de aquí?','Тебе что-нибудь нужно, прежде чем мы отсюда уйдём?'],
 ['mateo','Agua. Y que no hagáis de esto una derrota.','Вода. И не делайте из этого поражение.'],
 ['nikita','No lo es.','Это не поражение.'],
].map(([speaker,text,translation])=>({speaker,text,translation})),['débil','duele','Sentirse mejor','estar en forma','Me duele la cabeza.','Tengo tos desde ayer.','Hoy me siento mejor.','Estoy cansado de trabajar.']);
save('b1','13',[
 ['denis','¿Quieres que vaya? Puedo ayudar.','Ты хочешь, чтобы я приехал? Я могу помочь.'],
 ['nikita','Quiero ayuda. Pero primero quiero hablar contigo, no recibir otro plan ya decidido.','Я хочу помощи. Но сначала хочу поговорить с тобой, а не получить очередной уже принятый план.'],
 ['denis','¿Inés está contigo?','Инес с тобой?'],
 ['nikita','Sí. Estamos escuchándote.','Да. Мы тебя слушаем.'],
 ['denis','Entonces lo digo delante de los dos: hablaré contigo antes de aceptar nada.','Тогда скажу при вас обоих: прежде чем на что-то согласиться, я поговорю с тобой.'],
 ['nikita','Necesito confianza, no solo una promesa.','Мне нужно доверие, а не только обещание.'],
 ['denis','En mi última relación de pareja me dijeron lo mismo. Yo decidía y después lo explicaba.','В последних отношениях мне говорили то же самое. Я принимал решения, а потом объяснял их.'],
 ['nikita','No sabía que habías tenido ese problema.','Я не знал, что у тебя была такая проблема.'],
 ['denis','La convivencia no fue fácil. Creía que el compromiso consistía en resolverlo todo rápido.','Жить вместе было непросто. Я думал, что обязательства — это быстро всё решать.'],
 ['ines','¿Y la otra persona podía decidir?','А другой человек мог принимать решения?'],
 ['denis','No tanto como decía yo. Llegamos al matrimonio, pero no aprendí a escuchar.','Не так часто, как я утверждал. Мы поженились, но слушать я не научился.'],
 ['nikita','¿Por qué nunca lo contaste?','Почему ты никогда не рассказывал?'],
 ['denis','Me daba vergüenza. Después de la separación vino el divorcio. Prefería decir que estaba ocupado.','Мне было стыдно. После разъезда последовал развод. Я предпочитал говорить, что занят.'],
 ['nikita','No voy a decidir qué tendrías que haber hecho por ella. Pero conmigo necesito respeto mutuo.','Я не буду решать, как тебе следовало поступать с ней. Но со мной нужно взаимное уважение.'],
 ['denis','Te tengo cariño. No quiero perder también a mi amigo.','Ты мне дорог. Я не хочу потерять ещё и друга.'],
 ['nikita','Entonces tu apoyo no puede sustituir mis decisiones.','Тогда твоя поддержка не должна заменять мои решения.'],
 ['denis','Lo entiendo. Si voy, acordaremos antes qué parte puedo hacer.','Я понимаю. Если приеду, мы заранее договоримся, какую часть работы я могу взять на себя.'],
 ['ines','Eso sí se puede escribir en un plan. Y cambiarlo si alguien no está de acuerdo.','Вот это можно записать в плане. И изменить, если кто-то не согласен.'],
 ['nikita','Y habla completo, Denis. También cuando la verdad sea incómoda.','И говори всё, Денис. Даже когда правда неудобная.'],
 ['denis','De acuerdo. Te escucho.','Хорошо. Я слушаю.'],
].map(([speaker,text,translation],i)=>({speaker,text,translation,...(i===0?{caption:'Денис звонит из Севильи. Никита кладёт телефон так, чтобы Инес тоже слышала разговор.'}:{})})),['relación de pareja','convivencia','compromiso','matrimonio','divorcio','separación','confianza','respeto mutuo','apoyo','cariño']);
save('b1','93',[
 ['paloma','No fui la única autora.','Я была не единственным автором.'],
 ['nikita','Entonces no es solo tu descubrimiento.','Значит, это не только твоё открытие.'],
 ['ines','Puede seguir siendo un gran trabajo.','Работа всё равно может быть выдающейся.'],
 ['paloma','Pero no un trabajo solo mío.','Но не только моей.'],
 ['nikita','El nombre tiene que volver.','Имя должно вернуться.'],
 ['paloma','Fuimos a explorar aquel valle juntos. Yo no habría llegado sola.','Мы вместе отправились исследовать ту долину. Одна я бы не дошла.'],
 ['ines','¿Cómo era él fuera del trabajo?','Каким он был вне работы?'],
 ['paloma','Le gustaba perderse por la ciudad. Yo siempre llevaba una ruta marcada.','Он любил бродить по городу без маршрута. А у меня всегда был размечен путь.'],
 ['nikita','¿Y en la montaña?','А в горах?'],
 ['paloma','Recorrimos el camino juntos. Lo que más me gustó fue el paisaje. Él miraba cosas que yo pasaba por alto.','Мы вместе прошли тот путь. Больше всего мне понравился пейзаж. Он замечал то, мимо чего я проходила.'],
 ['ines','¿Por eso trabajabais juntos?','Поэтому вы работали вместе?'],
 ['paloma','Sí. Decíamos: «Vale la pena visitarlo». Pensábamos solo en el valle.','Да. Мы говорили: «Это место стоит посетить». Мы думали только о долине.'],
 ['nikita','¿Y los viajes por la ciudad?','А поездки по городу?'],
 ['paloma','Yo decía: «Prefiero viajar por mi cuenta». Él se reía y venía igualmente.','Я говорила: «Предпочитаю путешествовать самостоятельно». Он смеялся и всё равно шёл со мной.'],
 ['ines','Pero había algo en lo que era más organizado que tú.','Но кое в чём он был собраннее тебя.'],
 ['paloma','Los billetes. Siempre decía: «Antes de que salgamos, revisa los billetes».','Билеты. Он всегда говорил: «Прежде чем выйдем, проверь билеты».'],
 ['nikita','Y al final desapareció su nombre de una hoja.','А в конце с листа исчезло его имя.'],
 ['paloma','Me acostumbré a firmar sola. No es una excusa.','Я привыкла подписываться одна. Это не оправдание.'],
 ['ines','Conservaremos esta versión con los dos nombres.','Мы сохраним эту версию с обоими именами.'],
 ['paloma','Merece la pena corregirlo. Aunque no me devuelva lo que ya perdí.','Стоит это исправить. Даже если это не вернёт мне уже потерянного.'],
].map(([speaker,text,translation])=>({speaker,text,translation})),['explorar','Recorrimos','perderse por la ciudad','Merece la pena','Me acostumbré a','Lo que más me gustó fue el paisaje.','Prefiero viajar por mi cuenta','Antes de que salgamos, revisa los billetes','Vale la pena visitarlo']);
for(const [level,file,source,skill]of [['b1','005','7','es.b1.v02.13'],['b1','086','115','es.b1.v29.11'],['b1','131','174','es.b1.v44.19']]){
 const dir='content/editorial/es-'+level+'-v2/',p=dir+'scene-overrides.json',all=read(p),b=structuredClone(all[source]??read(dir+'dialogue-drafts/'+file+'.json').units.find(b=>b.source===source));
 let line,surface;
 if(source==='7'){line=b.lines.findIndex(l=>l.text.includes('No quiero ser maleducado'));b.lines[line].text='Quiero ser educado, pero necesito el archivo completo.';b.lines[line].translation='Я хочу быть вежливым, но мне нужен полный файл.';surface='educado';}
 if(source==='115'){line=b.lines.findIndex(l=>l.text.includes('La tengo yo.'));b.lines[line].text='La tengo yo. Y llegar el último no es una derrota. No estamos compitiendo.';b.lines[line].translation='Она у меня. И прийти последним — не поражение. Мы не соревнуемся.';surface='derrota';}
 if(source==='174'){line=b.lines.findIndex(l=>l.text.includes('Merece la pena'));surface='Merece la pena';b.lines[line].text='Merece la pena prepararse bien. No podemos garantizarlo todo.';b.lines[line].translation='Стоит как следует подготовиться. Мы не можем гарантировать всё.';for(const l of b.lines)if(l.text.includes('repites la señal acordada y esperas')){l.text='Si no tienes ni idea de lo que ha pasado, no confirmes la ruptura. Dinos que no puedes confirmarla.';l.translation='Если ты понятия не имеешь, что произошло, не подтверждай разрыв. Скажи, что не можешь его подтвердить.';}}
 b.contexts=b.contexts.filter(c=>c.key!==skill);const word=read(dir+'units.json').find(u=>String(u.number)===source).notes.find(n=>n.key===skill);b.contexts.push({key:skill,line,surface,translation:word.meaning});all[source]=b;fs.writeFileSync(p,JSON.stringify(all,null,2)+'\n');
}
const voice={voice:'es-419-tutor-10',gender:'female',name:'Специалист',language:'Spanish (Latin America)',direction:'An adult female wildlife specialist, calm and matter-of-fact. Clear natural Latin American Spanish. Natural conversational pace, about 130 to 145 words per minute. Read exactly the supplied line. No introduction, music, effects, or reading of instructions.'};fs.writeFileSync('content/editorial/es-b1-v2/voice-overrides.json',JSON.stringify({'person-d1931b38f':voice},null,2)+'\n');
console.log('Authored contextual vocabulary corrections and specialist voice');
