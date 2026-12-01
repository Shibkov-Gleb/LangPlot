import fs from 'node:fs';
const dir='content/editorial/es-b1-v2/',read=p=>JSON.parse(fs.readFileSync(p)),units=read(dir+'units.json'),overrides=read(dir+'scene-overrides.json');
const data=[
 ['114b',[
  ['paloma','Hay que reparar este tramo antes de usarlo para evacuar.','Нужно отремонтировать этот участок, прежде чем использовать его для эвакуации.'],
  ['nikita','El pago no debe depender del tesoro.','Оплата не должна зависеть от сокровища.'],
  ['ines','Podemos dejar la cantidad acordada.','Мы можем оставить согласованную сумму.'],
  ['paloma','Y comprobar el trabajo después.','И потом проверить работу.'],
  ['nikita','¿Os molesta la radio? La tengo muy baja.','Вам не мешает радио? Я сделал очень тихо.'],
  ['ines','¿Qué estás escuchando?','Что ты слушаешь?'],
  ['nikita','La final de un torneo. No quería perderme todo el campeonato.','Финал турнира. Не хотелось пропустить весь чемпионат.'],
  ['paloma','Mientras puedas oírnos a nosotras también.','Главное, чтобы ты слышал и нас.'],
  ['nikita','Claro. Solo soy un aficionado. No voy a abandonar el trabajo.','Конечно. Я всего лишь болельщик. Работу я не брошу.'],
  ['ines','¿Quién va ganando?','Кто выигрывает?'],
  ['nikita','Nadie. El marcador sigue uno a uno.','Пока никто. На табло по-прежнему один — один.'],
  ['ines','¿Y termina con un empate?','И закончится ничьей?'],
  ['nikita','En esta competición tiene que haber un ganador. Puede haber prórroga.','В этом соревновании должен быть победитель. Возможно дополнительное время.'],
  ['paloma','Has levantado la cabeza. ¿Qué ha pasado?','Ты поднял голову. Что случилось?'],
  ['nikita','El rival ha pedido una falta. El árbitro está hablando con los jugadores.','Соперник требует зафиксировать нарушение. Судья разговаривает с игроками.'],
  ['ines','Se oye más a la afición del equipo que a los comentaristas.','Болельщиков команды слышно громче, чем комментаторов.'],
  ['nikita','Quieren la victoria hoy. Yo también, pero puedo esperar.','Они хотят победы сегодня. Я тоже, но я могу подождать.'],
  ['paloma','Entonces apunta esto. Esta es la cantidad para la reparación.','Тогда запиши. Вот сумма на ремонт.'],
  ['nikita','La dejamos aunque no encontremos nada.','Мы оставим её, даже если ничего не найдём.'],
  ['ines','Exacto. Ese dinero ya tiene un destino.','Именно. У этих денег уже есть назначение.'],
  ['nikita','Apuntado. Ahora sí puedo escuchar un minuto.','Записано. Теперь можно минуту послушать.'],
 ],['torneo','campeonato','competición','rival','árbitro','aficionado','afición del equipo','marcador','empate','victoria']],
 ['126',[
  ['nikita','¿Puedo ayudarle a la persona encargada?','Я могу помочь ответственному специалисту?'],
  ['paloma','Pregúntale a ella. Yo le llevo agua.','Спроси у неё. Я несу ей воду.'],
  ['ines','Para mí, lo mejor es no improvisar.','По-моему, лучше не действовать наугад.'],
  ['person-d1931b38f','Gracias. Llevo varias horas aquí y no he bebido nada.','Спасибо. Я здесь уже несколько часов и ничего не пила.'],
  ['nikita','Dejo la botella en la mesa. ¿El ave es de alguien? ¿Es un animal doméstico?','Оставлю бутылку на столе. Птица чья-то? Это домашнее животное?'],
  ['person-d1931b38f','No. Es un animal salvaje. Necesito que esta zona esté tranquila.','Нет. Это дикое животное. Мне нужно, чтобы здесь было спокойно.'],
  ['nikita','De pequeño cuidaba un conejo. Pero eso no me dice qué necesita esta ave.','В детстве я ухаживал за кроликом. Но это не значит, что я знаю, что нужно этой птице.'],
  ['person-d1931b38f','Exactamente. Cada especie necesita una atención diferente.','Именно. Каждому виду нужен свой подход.'],
  ['ines','¿Este es tu manual? La esquina está completamente gastada.','Это твой справочник? Угол совсем истёрся.'],
  ['person-d1931b38f','Sí. Esa página es sobre el ratón. La de la tortuga está marcada con la cinta azul.','Да. Эта страница о мыши. Страница о черепахе отмечена синей лентой.'],
  ['nikita','Se nota que lo usas mucho.','Видно, что ты часто им пользуешься.'],
  ['paloma','Nikita, hay un insecto junto a la botella.','Никита, рядом с бутылкой насекомое.'],
  ['nikita','¿Una abeja? Me aparto.','Пчела? Я отойду.'],
  ['ines','Es una mariposa. Está en la ventana.','Это бабочка. Она на окне.'],
  ['nikita','Desde aquí no la veía bien. Ayer sí que vi un mosquito: no me dejó dormir.','Отсюда я плохо её видел. Вчера я точно видел комара: он не дал мне поспать.'],
  ['person-d1931b38f','Bueno, ya tenéis tema para hablar fuera. Aquí necesito silencio un rato.','Что ж, у вас уже есть тема для разговора снаружи. Здесь мне некоторое время нужна тишина.'],
  ['nikita','Entendido. Entonces llevo lo que necesita y salgo.','Понял. Тогда я принесу необходимое и выйду.'],
  ['paloma','Yo me quedo cerca por si necesitas algo más.','Я останусь поблизости, если тебе понадобится что-то ещё.'],
 ],['animal doméstico','animal salvaje','especie','insecto','abeja','mariposa','mosquito','ratón','tortuga','tortuga']],
 ['143',[
  ['ines','Me importa que entiendas lo que me pides.','Мне важно, чтобы ты понимал, о чём меня просишь.'],
  ['nikita','Quiero que salgas viva también.','Я хочу, чтобы ты тоже вышла живой.'],
  ['paloma','La persona de fuera necesita la misma preparación.','Тому, кто будет снаружи, нужна такая же подготовка.'],
  ['ines','Entonces la hacemos. Pero preparar una tarea no es aceptar hacerla.','Тогда проведём её. Но подготовиться к задаче не значит согласиться её выполнить.'],
  ['nikita','Tienes razón. ¿Estás dispuesta a colaborar con nosotros en la preparación?','Ты права. Ты готова сотрудничать с нами на этапе подготовки?'],
  ['ines','Sí. Eso sí. No me pidas el resto como una prueba de solidaridad.','Да. На это согласна. Не проси остального как доказательства солидарности.'],
  ['nikita','No quería hacerlo. Pero quizá he sonado así.','Я этого не хотел. Но, возможно, прозвучало именно так.'],
  ['paloma','La convivencia aquí no ha sido fácil. Todos estamos cansados.','Жить и работать вместе здесь было непросто. Мы все устали.'],
  ['nikita','Cuando llegué, ni siquiera podía explicar una avería. Mi integración en el grupo fue lenta.','Когда я приехал, я даже не мог объяснить поломку. Моё вхождение в команду было медленным.'],
  ['ines','Y eso no te obliga a devolver cada favor arriesgándote. Ni a mí tampoco.','И это не обязывает тебя возвращать каждый долг, рискуя собой. И меня тоже.'],
  ['paloma','Tenemos una diversidad de habilidades. Eso no cambia la igualdad de trato.','У нас разные умения. Это не отменяет равного отношения ко всем.'],
  ['ines','Mi participación incluye poder preguntar y poder decir que no.','Моё участие предполагает возможность задавать вопросы и отказываться.'],
  ['nikita','De acuerdo. La iniciativa para poner tus condiciones es tuya.','Хорошо. Инициатива в определении твоих условий — за тобой.'],
  ['ines','Mi apoyo social no cabe en esta radio. Tengo gente esperándome en casa.','Мой круг поддержки не помещается в этой рации. Меня ждут дома.'],
  ['nikita','Lo tendré presente cuando hablemos de la salida.','Я буду помнить об этом, когда мы будем обсуждать выход.'],
  ['paloma','Primero probamos la acción y la señal. Después confirmamos quién puede asumir la tarea.','Сначала проверяем действие и сигнал. Потом подтверждаем, кто может взять задачу на себя.'],
  ['ines','Así sí podemos empezar.','Вот так можно начинать.'],
 ],['solidaridad','igualdad','convivencia','integración','diversidad','participación','apoyo social','iniciativa','colaborar con']],
];
for(const [source,rows,surfaces]of data){const u=units.find(u=>String(u.number)+(u.route==='F'?'b':'')===source),lines=rows.map(([speaker,text,translation])=>({speaker,text,translation}));
 const words=u.notes.filter(n=>n.kind==='word');
 // The animal vocabulary has conejo before tortuga.
 if(source==='126')surfaces[8]='conejo';
 const contexts=words.map((w,i)=>{const surface=surfaces[i],pattern=new RegExp('(?<![\\p{L}])'+surface+'(?![\\p{L}])','iu'),line=lines.findIndex(l=>pattern.test(l.text));if(line<0)throw Error(w.title);return{key:w.key,line,surface:pattern.exec(lines[line].text)[0],translation:w.meaning};});
 overrides[source]={source,lines,contexts};
}
const draft=read(dir+'dialogue-drafts/090.json').units.find(u=>u.source==='121');
for(const l of draft.lines)if(l.text.includes('Si llover a cántaros')){l.text='Si empieza a llover a cántaros, ni siquiera intentamos cruzar.';l.translation='Если начнёт лить как из ведра, мы даже не станем пытаться перейти.';}
overrides['121']=draft;
fs.writeFileSync(dir+'scene-overrides.json',JSON.stringify(overrides,null,2)+'\n');
const phones=read(dir+'phones.json');phones['42']={contact:'ines',goal:'Сохранить точную формулировку из повестки встречи.',opening:'Te envío mi nota: en el orden del día figuraba revisar la ruta. ¿La usamos así?',translation:'Отправляю свою заметку: в повестке значилась проверка маршрута. Оставим эту формулировку?',answers:[{text:'Sí. Revisar la ruta no significa que ya esté lista para salir.',translation:'Да. Проверить маршрут не значит, что он уже готов к выходу.',response:'Exacto. Mantendré esa diferencia en la copia.',responseTranslation:'Именно. Сохраню это различие в копии.'}],closing:'Hasta luego.',closingTranslation:'До скорого.'};fs.writeFileSync(dir+'phones.json',JSON.stringify(phones,null,2)+'\n');
console.log('Authored final Spanish corrections');
