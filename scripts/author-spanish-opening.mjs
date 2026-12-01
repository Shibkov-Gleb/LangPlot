import fs from 'node:fs';
const dir='content/editorial/es-a1-v2/';
const source=JSON.parse(fs.readFileSync(dir+'source.json','utf8'));
const staff='person-b3b66a6d8',driver='person-c60c5685d';
const l=(speaker,text,translation,caption)=>({speaker,text,translation,...(caption?{caption}:{})});
const stories={
 1:{stage:'Севилья. Никита проходит к выходу и снова смотрит на фотографию Дениса в телефоне. Друг обещал встретить его лично. У стойки информации стоит одна женщина; под её кружкой лежит конверт с именем Никиты. Она замечает взгляд и освобождает место у стойки. Сначала можно спокойно выслушать разговор: все реплики переводятся, слова и конструкции открываются по нажатию.',lines:[
  l(staff,'Hola. Me llamo Ana.','Здравствуйте. Меня зовут Ана.','Ана поворачивает к себе бейдж, чтобы имя было легче прочитать.'),
  l('nikita','Hola. Me llamo Nikita.','Здравствуйте. Меня зовут Никита.','Он повторяет знакомую по дороге фразу целиком.'),
  l(staff,'Mucho gusto, Nikita.','Очень приятно, Никита.'),
  l('nikita','Mucho gusto, Ana.','Очень приятно, Ана.'),
  l(staff,'¿Nikita Orlov?','Никита Орлов?','Она показывает на имя, написанное на конверте. Вопрос понятен по интонации и знакам ¿ ?.'),
  l('nikita','Sí. Nikita Orlov.','Да. Никита Орлов.'),
  l(staff,'¿Denis Safonov?','Денис Сафонов?','Ана замечает фотографию на включённом экране.'),
  l('nikita','Sí. Denis.','Да. Денис.'),
  l(staff,'No. Denis no.','Нет. Не Денис.','Ана касается подписи на конверте и качает головой: получать должен Никита.'),
  l('nikita','Nikita, sí. Gracias, Ana.','Никита, да. Спасибо, Ана.','Он убирает телефон: знакомое имя не означает, что друг уже пришёл.'),
  l(staff,'De nada, Nikita.','Не за что, Никита.')
 ],extraWords:['V01.11'],phone:{contact:staff,goal:'Ана прислала приветствие. Поблагодарите её за помощь — ничего разыскивать в чате пока не нужно.',opening:'Hola, Nikita.',translation:'Привет, Никита.',answers:[{text:'Gracias, Ana.',translation:'Спасибо, Ана.',response:'De nada, Nikita.',responseTranslation:'Не за что, Никита.'},{text:'Hola, Ana. Gracias.',translation:'Привет, Ана. Спасибо.',response:'De nada.',responseTranslation:'Не за что.'}],closing:'Gracias.',closingTranslation:'Спасибо.'}},
 2:{stage:'Никита всё ещё у стойки. Он собирается обратиться к Ане снова, но не уверен, уместно ли говорить с незнакомым человеком так же, как с другом. Ана замечает заминку и помогает выбрать вежливое обращение. В её маленьком настольном справочнике есть приветствия для разного времени суток; его можно открыть, но основное объяснение прозвучит в сцене.',lines:[
  l(staff,'Buenos días, Nikita.','Доброе утро, Никита.'),
  l('nikita','Buenos días, Ana.','Доброе утро, Ана.'),
  l(staff,'Yo soy Ana. Usted es Nikita.','Я Ана. Вы Никита.','Usted — вежливое обращение к одному человеку. Формы soy/es пока видны в готовых фразах.'),
  l('nikita','¿Y usted?','А Вы?','Никита пробует вежливую форму, а не весь набор местоимений сразу.'),
  l(staff,'Ana. Sí, usted.','Ана. Да, «Вы».','Она с улыбкой указывает на usted в коротком примере на экране.'),
  l('nikita','Buenos días.','Доброе утро.','Он смотрит на утренние часы над стойкой.'),
  l(staff,'Buenas tardes, después.','«Добрый день» — позже.','Ана показывает на дневное время в справочнике: это пример приветствия, а не новый час встречи.'),
  l(staff,'Buenas noches, por la noche.','«Добрый вечер» или «спокойной ночи» — ночью.','Нажатие открывает перевод готового сочетания; строить такие фразы самостоятельно пока не потребуется.'),
  l('nikita','Gracias. Hasta luego, Ana.','Спасибо. До скорого, Ана.','Никита собирается отойти, но замечает оставленную ручку.'),
  l(staff,'Hasta luego. Adiós.','До скорого. До свидания.'),
  l(staff,'Hasta mañana: otro día.','«До завтра» — в другой день.','Она объясняет последнюю формулу из справочника, не обещая завтрашней встречи.')
 ],phone:{contact:staff,goal:'Попрощайтесь с Аной до следующего разговора, без обещания встретиться завтра.',opening:'Hasta luego, Nikita.',translation:'До скорого, Никита.',answers:[{text:'Hasta luego, Ana.',translation:'До скорого, Ана.',response:'Adiós, Nikita.',responseTranslation:'До свидания, Никита.'},{text:'Adiós, Ana.',translation:'До свидания, Ана.',response:'Hasta luego.',responseTranslation:'До скорого.'}],closing:'Adiós.',closingTranslation:'До свидания.'}},
 3:{stage:'У конверта нет обратного адреса. Ана открывает сообщение курьерской службы: доставку заказали заранее. Подпись отправителя не доказывает, что Денис сейчас в аэропорту. Никита понимает это раньше, чем находит слова для вопроса. Затем обнаруживает в своей руке ручку со стойки и возвращается.',lines:[
  l('nikita','Disculpe, Ana.','Извините, Ана.','Disculpe помогает вежливо привлечь внимание незнакомого человека.'),
  l(staff,'Sí, Nikita.','Да, Никита.'),
  l('nikita','Perdón.','Простите.','Он возвращает ручку и разжимает пальцы, будто его поймали на чём-то более серьёзном.'),
  l(staff,'No pasa nada.','Ничего страшного.','Готовая фраза утешения: её можно перевести, но заполнять в задании не придётся.'),
  l('nikita','La firma, por favor.','Подпись, пожалуйста.','Он указывает на две фамилии на документе. Por favor сопровождает просьбу.'),
  l(staff,'Usted es Nikita. Denis es el remitente.','Вы Никита. Денис — отправитель.','Ана показывает на разные поля. Значение remitente видно из подписи поля, оно не проверяется на память.'),
  l('nikita','Soy Nikita. Soy de Rusia.','Я Никита. Я из России.'),
  l(staff,'Nikita es de Rusia. Sí.','Никита из России. Да.','Ана сверяет произнесённое имя со строкой в документе.'),
  l('nikita','Muchas gracias, Ana.','Большое спасибо, Ана.'),
  l(staff,'De nada, Nikita.','Не за что, Никита.'),
  l('nikita','Gracias. Hasta luego.','Спасибо. До скорого.')
 ],phone:{contact:staff,goal:'Ответьте на благодарность Аны за возвращённую ручку.',opening:'Muchas gracias, Nikita.',translation:'Большое спасибо, Никита.',answers:[{text:'De nada, Ana.',translation:'Не за что, Ана.',response:'Hasta luego, Nikita.',responseTranslation:'До скорого, Никита.'},{text:'De nada. Hasta luego.',translation:'Не за что. До скорого.',response:'Hasta luego.',responseTranslation:'До скорого.'}],closing:'Hasta luego.',closingTranslation:'До скорого.'}},
 4:{stage:'За стеклянной дверью ждёт водитель заранее оплаченного трансфера. Он узнаёт Никиту по фотографии. Никита ещё раз звонит Денису; вызов обрывается. На обычный вопрос о делах хочется ответить привычным «всё хорошо», но водитель замечает его взгляд на экран. Сколько тревоги показать незнакомому человеку, решит игрок.',lines:[
  l(driver,'Buenos días. ¿Nikita Orlov?','Доброе утро. Никита Орлов?'),
  l('nikita','Sí. Soy Nikita.','Да. Я Никита.'),
  l(driver,'¿Qué tal?','Как дела?','Это готовая разговорная формула. Здесь не требуется разбирать каждое слово отдельно.'),
  l('nikita','Muy bien, gracias.','Очень хорошо, спасибо.','Никита отвечает автоматически и снова смотрит на телефон.'),
  l(driver,'¿Bien?','Хорошо?','Водитель не торопится брать рюкзак: ответ и выражение лица не совпали.'),
  l('nikita','No. Mal. Denis...','Нет. Плохо. Денис…','Теперь короткий ответ звучит честнее.'),
  l(driver,'Vale.','Ладно.','Он убирает руку с двери и даёт Никите время договорить.'),
  l('nikita','¿Denis vive aquí?','Денис живёт здесь?','Водитель показывает известный ему адрес трансфера. Это вопрос об адресе, а не подтверждение местонахождения Дениса.'),
  l(driver,'Sí, vive aquí.','Да, живёт здесь.','Здесь — по указанному адресу; водитель не утверждает, что Денис сейчас дома.'),
  l('nikita','Vale. Gracias.','Хорошо. Спасибо.'),
  l(driver,'Hasta luego, Ana.','До скорого, Ана.','Водитель кивает сотруднице через стекло и открывает пассажирскую дверь.')
 ],phone:{contact:driver,goal:'Коротко ответьте водителю о своём состоянии. Можно признать тревогу или сказать, что всё хорошо.',opening:'Nikita, ¿qué tal?',translation:'Никита, как дела?',answers:[{text:'Mal.',translation:'Плохо.',response:'Vale, Nikita.',responseTranslation:'Понял, Никита.'},{text:'Bien, gracias.',translation:'Хорошо, спасибо.',response:'Vale. Gracias.',responseTranslation:'Хорошо. Спасибо.'}],closing:'Hasta luego.',closingTranslation:'До скорого.'}},
 5:{stage:'Пока машина стоит у выезда, Никита перечитывает имя получателя и адрес трансфера. Водитель не может объяснить исчезновение Дениса, зато может проверить, того ли пассажира он забрал. Никита решает не кивать автоматически: сначала дослушивает вопрос, потом отвечает. Новых сведений о Денисе эта сверка не даёт.',lines:[
  l(driver,'¿Usted es Nikita Orlov?','Вы Никита Орлов?','Водитель сверяет имя в своём заказе.'),
  l('nikita','Sí. Soy Nikita Orlov.','Да. Я Никита Орлов.'),
  l(driver,'¿Denis Safonov?','Денис Сафонов?','Следующая строка относится к заказчику, не к пассажиру.'),
  l('nikita','No. Yo soy Nikita.','Нет. Я Никита.','Yo подчёркивает различие между двумя людьми.'),
  l(driver,'Vale. Muy bien, Nikita.','Хорошо. Отлично, Никита.'),
  l('nikita','¿Denis vive aquí?','Денис живёт здесь?','Он снова указывает на адрес, чтобы не спутать его с местом сегодняшней встречи.'),
  l(driver,'Sí. Denis vive aquí.','Да. Денис живёт здесь.'),
  l('nikita','Muchas gracias.','Большое спасибо.'),
  l(driver,'De nada. ¿Qué tal?','Не за что. Как дела?','После проверки имени водитель спрашивает уже о самом Никите.'),
  l('nikita','Mal, pero gracias.','Плохо, но спасибо.','Pero — «но»: новая связка видна с переводом, её пока не нужно вспоминать в задании.')
 ],phone:{contact:driver,goal:'Подтвердите водителю имя пассажира в заказе.',opening:'¿Nikita Orlov?',translation:'Никита Орлов?',answers:[{text:'Sí. Soy Nikita Orlov.',translation:'Да. Я Никита Орлов.',response:'Vale. Gracias, Nikita.',responseTranslation:'Хорошо. Спасибо, Никита.'},{text:'Sí. Nikita Orlov.',translation:'Да. Никита Орлов.',response:'Vale, Nikita.',responseTranslation:'Хорошо, Никита.'}],closing:'Gracias.',closingTranslation:'Спасибо.'}}
};
stories[6]={stage:'У стойки пансиона Никиту встречает Пилар. После дороги трудно разобрать даже знакомые звуки: хозяйка слышит имя не сразу. Никита собирается просто кивнуть, но замечает чужую букву в записи и мягко поправляет её. Пилар не обижается — придвигает журнал, чтобы он мог проверить написание.',lines:[
 l('pilar','Hola. Soy Pilar.','Здравствуйте. Я Пилар.'),
 l('nikita','Hola, Pilar. Me llamo Nikita.','Здравствуйте, Пилар. Меня зовут Никита.'),
 l('pilar','Mucho gusto. ¿Nikita?','Очень приятно. Никита?','Она останавливает ручку над журналом.'),
 l('nikita','Nikita. Ni-ki-ta.','Никита. Ни-ки-та.','Он произносит имя по слогам, не повышая голос.'),
 l('pilar','Nikita. Vale.','Никита. Хорошо.','Теперь имя написано верно.'),
 l('pilar','¿Qué tal?','Как дела?'),
 l('nikita','Mal. Mi amigo Denis...','Плохо. Мой друг Денис…','Пилар смотрит на погасший экран телефона, но не делает выводов о Денисе.'),
 l('pilar','La habitación está lista.','Комната готова.','Она кладёт рядом ключ. Можно сначала поставить вещи, а потом продолжить разговор.'),
 l('nikita','La habitación. Bien. Gracias.','Комната. Хорошо. Спасибо.'),
 l('pilar','De nada, Nikita.','Не за что, Никита.')
 ],extraTitles:['la habitación','el amigo'],phone:{contact:'pilar',goal:'Пилар прислала приветствие, чтобы у Никиты остался её контакт. Ответьте и поблагодарите её.',opening:'Hola, Nikita. Soy Pilar.',translation:'Привет, Никита. Я Пилар.',answers:[{text:'Hola, Pilar. Gracias.',translation:'Здравствуйте, Пилар. Спасибо.',response:'De nada, Nikita.',responseTranslation:'Не за что, Никита.'},{text:'Gracias, Pilar.',translation:'Спасибо, Пилар.',response:'De nada.',responseTranslation:'Не за что.'}],closing:'Hasta luego.',closingTranslation:'До скорого.'}};
stories[7]={lines:[
 l('pilar','El nombre es Nikita. ¿Y el apellido?','Имя — Никита. А фамилия?','Пилар ведёт пальцем по отдельным полям, не предлагая переписать чужие данные.'),
 l('nikita','Mi apellido es Orlov.','Моя фамилия Орлов.'),
 l('pilar','Gracias. La edad: ¿veinticuatro?','Спасибо. Возраст: двадцать четыре?','Никита показывает нужную строку документа. Это возраст, а не номер комнаты.'),
 l('nikita','Sí. Tengo veinticuatro años.','Да. Мне двадцать четыре года.'),
 l('pilar','Tiene veinticuatro años. Vale.','Вам двадцать четыре года. Хорошо.','Обращаясь вежливо, Пилар говорит tiene; о себе Никита сказал tengo.'),
 l('pilar','Esta es la dirección.','Вот адрес.','Она показывает свою карточку пансиона — место, где можно найти Никиту во время поездки.'),
 l('nikita','¿La calle?','Улица?'),
 l('pilar','Sí. Este es el número.','Да. Вот номер дома.','Она переводит палец с названия улицы на соседнее поле.'),
 l('pilar','El piso también aparece aquí.','Этаж тоже указан здесь.','В этом адресе piso означает этаж; в другом контексте слово может обозначать квартиру.'),
 l('nikita','¿El código postal está aquí?','Почтовый индекс здесь?','Он проверяет подпись поля, не выдумывая незнакомый индекс.'),
 l('pilar','Sí, aquí. ¿Tiene teléfono?','Да, здесь. У вас есть телефон?'),
 l('nikita','Sí. Tengo teléfono.','Да. У меня есть телефон.'),
 l('pilar','El teléfono... el número, después.','Телефон… номер — потом.','Пилар понимает ответ буквально и показывает поле номера; к цифрам они вернутся отдельно.'),
 l('nikita','Vale. Muchas gracias, Pilar.','Хорошо. Большое спасибо, Пилар.')
 ],phone:{contact:'pilar',goal:'Пилар услышала фамилию, но для формы просит прислать её письменно. Напишите Orlov.',opening:'El apellido, por favor.',translation:'Фамилию, пожалуйста.',answers:[{text:'Orlov.',translation:'Орлов.',response:'Gracias, Nikita.',responseTranslation:'Спасибо, Никита.'},{text:'Mi apellido es Orlov.',translation:'Моя фамилия Орлов.',response:'Gracias. Orlov.',responseTranslation:'Спасибо. Орлов.'}],closing:'Hasta luego.',closingTranslation:'До скорого.'}};
for(const [number,s]of Object.entries(stories)){
 const b=source.blocks.find(b=>b.number===Number(number)&&!b.suffix);s.contexts=[];
 const prior=JSON.parse(fs.readFileSync('content/lessons/es-a1-'+String(number).padStart(3,'0')+'.json','utf8'));
 const words=[...new Map([...b.words,...prior.lesson.notes.filter(n=>n.kind==='word').map(n=>({id:n.key.slice(6).toUpperCase(),title:n.title,meaning:n.meaning})),...(s.extraWords??[]).map(id=>source.blocks.flatMap(b=>b.words).find(w=>w.id===id)),...(s.extraTitles??[]).map(title=>source.blocks.flatMap(b=>b.words).find(w=>w.title===title||w.title.startsWith(title+' / '))).filter(Boolean)].map(w=>[w.id,w])).values()];
 for(const w of words){const key='es.a1.'+w.id.toLowerCase(),target=w.title.replace(/[.!?¿¡]+$/g,'').toLocaleLowerCase('es');let found;
  for(const [line,a]of s.lines.entries()){const at=a.text.toLocaleLowerCase('es').indexOf(target);if(at>=0){found={key,line,surface:a.text.slice(at,at+target.length),translation:w.meaning};break;}}
  if(!found){for(const form of target.split(/\s*\/\s*/)){const short=form.replace(/^(?:el|la|los|las|un|una) /,'');for(const [line,a]of s.lines.entries()){const at=a.text.toLocaleLowerCase('es').indexOf(short);if(at>=0){found={key,line,surface:a.text.slice(at,at+short.length),translation:w.meaning};break;}}if(found)break;}}if(!found)throw Error('Opening word missing '+number+'/'+w.title);s.contexts.push(found);
 }
 s.source=number;s.grammar={line:0,surface:s.lines[0].text};
}
fs.writeFileSync(dir+'opening.json',JSON.stringify(stories,null,2)+'\n');
