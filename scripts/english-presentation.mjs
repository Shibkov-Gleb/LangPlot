// Source scene locations are retained when several short source units become one lesson.
const art=name=>'assets/english-v2/'+name+'.webp';
export function backgroundFor(level,u,previous){
 if(level==='a2')return;
 const n=u.number,l=u.p.lesson.presentation.location.toLowerCase();
 if(level==='a1'){
  if(n<=6)return 'assets/new-courses/airport.webp';
  if(n<=10)return art('mountain-road');
  if(n<=28&&![14,23,24].includes(n)||n>=44&&n<=49)return art('guesthouse-lobby');
  if(n>=82&&n<=108||n>=163&&n<=168||n>=180&&n<=188)return art('school-june');
  if(n>=176&&n<=178)return art('boarded-house');
  if(n>=169&&n<=175||n>=189&&n<=196)return n>=189?art('office-canopy'):'assets/season/trail.webp';
 }
 if(level==='b1'&&n>=268&&n<=285)return art('office-canopy');
 if(level==='b1'&&n===286)return art('town-library');
 if(/кухн/.test(l))return /ады|нэлл/.test(l)?'assets/season/family.webp':art('plain-kitchen');
 if(/сайлас/.test(l))return art('bookbindery');
 if(/дом нэлл|дом ады/.test(l))return 'assets/season/family.webp';
 if(/магазин|прилав|касс|витрин/.test(l))return art('general-store');
 if(/кафе|столик/.test(l))return /перед|у входа|возле|задняя дверь|у кафе|переход/.test(l)?art('jo-cafe-yard'):'assets/first-act/diner.webp';
 if(/библиотек|заняти|учебный стол|комната для встреч|комната встреч|комната отдыха|кабинет|компьютер|связ|регистрац|координатор|дежурств|редакцион|общий стол|кружок/.test(l))return art('town-library');
 if(/школьн|школ|общий зал/.test(l))return /двор|у школы|площадк|вход/.test(l)?'assets/new-courses/courtyard.webp':level==='a1'?art('school-june'):'assets/season/hall.webp';
 if(/горн|дорог|развилк|троп|поворот/.test(l))return level==='a1'?art('mountain-road'):'assets/season/trail.webp';
 if(/автобус|отправлен|остановк|конечная|рейс/.test(l))return /автобус/.test(l)?'assets/last-row/cabin.webp':'assets/season/depot.webp';
 if(/комнат|жиль|гостиничн.*стол|стол хозяйки|у окна|телефон у открытого/.test(l))return art('upstairs-room');
 if(/мастерск/.test(l))return /двор|у |возле|площадк|ворот/.test(l)?'assets/new-courses/courtyard.webp':'assets/first-act/workshop.webp';
 if(/крыт|стар.*здан|стар.*контор|подход к стар|навес/.test(l))return art('office-canopy');
 if(/дом марты|двери марты|у двери луиса|скамья.*дом|крыльц/.test(l))return 'assets/season/porch.webp';
 if(/^та же|^то же|^стол у окна|^телефон|^общий стол|^место отправления/.test(l))return previous;
 if(/гостиниц|площад|улиц|двор|въезд|ворот|проход|прачеч|загон|пристрой/.test(l))return level==='b1'?art('jo-cafe-yard'):'assets/new-courses/courtyard.webp';
 return previous;
}
export function portraitFor(level,speaker,source,fallback){
 const name=level==='a1'?({ada:'ada-2006',ben:'ben-2006',luis:'luis-2006',dot:'dot-2006','person-2d27dec5':'ellen-2006',anna:'anna-2006',lev:'lev-2006'}[speaker]):({tom:source<=17?'tom-2026':'tom-empty-2026',ed:'ed-2026',rosa:'rosa-2026',silas:'silas-2026',vera:'vera-2026'}[speaker]);
 if(level==='a1'&&speaker==='marta'&&source>=190&&source<=197)return art('marta-empty-2006');
 // Off-screen Russian phone voices must never display the adult 2026 portraits in 2006.
 if(level==='a1'&&['anna','lev'].includes(speaker))return;
 return name?art(name):fallback?.replace(/\.png$/,'.webp');
}
const page=(id,eyebrow,title,paragraphs,image,imageAlt)=>({id,eyebrow,title,paragraphs,image:'/'+image,imageAlt,imagePosition:'center'});
export function prologueFor(level){
 if(level==='a1')return[
  page('leaving','Июнь 2006 · Россия','Адрес на бумаге',[
   'Илье Сомову тридцать два. В кармане — адрес автобусной мастерской в американских горах и письмо с предложением работы. По телефону всё звучало просто. В зале прилёта простыми кажутся только стрелки.',
   'Дома остались сестра Анна и её трёхлетний сын Лев. Илья обещал позвонить, когда устроится. Он знает несколько английских слов и привык кивать, чтобы не задерживать собеседника.'
  ],'assets/new-courses/airport.webp','Зал прилёта, где Илье предстоит найти встречающего'),
  page('road','Каскадные горы · Вашингтон','Дальний рейс',[
   'Олдер-Свитч стоит на горной дороге, по которой автобусы уходят раньше, чем расходится утренний туман. Там чинят машины, репетируют школьный спектакль и спорят, чей сейчас черёд ставить чайник.',
   'В новом городе Илье придётся просить повторить, ошибаться и узнавать людей по тому, как они отвечают на маленькую просьбу. Не каждое молчание будет означать, что его не поняли.'
  ],art('mountain-road'),'Дорога к Олдер-Свитчу'),
  page('arrival','Первый день','Пустая скамья',[
   'У выхода из аэропорта лежит табличка SOMOV. Рядом никого нет. Сотрудница поднимает глаза и здоровается.',
   'Не нужно заранее знать ответ. Слушайте знакомство, открывайте перевод реплик и нажимайте на слова и конструкции. Сначала вы увидите пример, а затем сможете ответить сами.'
  ],'assets/new-courses/airport.webp','Скамьи и стойки в зале ожидания')
 ];
 if(level==='b1')return[
  page('move','Ноябрь 2026 · Олдер-Свитч','После мастерской',[
   'Мастерская продана. Илья складывает старые бумаги в коробки, а Лев помогает отнести последние вещи. В соседнем кафе Джо готовит обед; за окном темнеет слишком рано.',
   'О событиях прошлого здесь помнят по-разному. Законченный разговор ещё не делает человека спокойным, а признанная ошибка не говорит ему, как жить дальше.'
  ],'assets/first-act/workshop.webp','Мастерская перед переездом'),
  page('yard','Два соседних здания','Короткий путь',[
   'Том собирается отнести деревянный домик для птиц в склад по другую сторону двора. От одной двери до другой — несколько шагов. Лев остаётся у кафе, среди чашек, коробок и разговоров о работе.',
   'На этой дороге не должно быть места, где можно потеряться. Пока никто даже не думает проверить, так ли это.'
  ],art('jo-cafe-yard'),'Двор между кафе и соседним складом'),
  page('start','Между остановками','Сказать точно',[
   'Вы играете за Льва. Он уже может поддержать разговор, объяснить свой выбор и попросить уточнить источник сведений. Иногда безопаснее сказать «я пока не знаю», чем закончить чужую фразу.',
   'Ваши решения определят, кому доверят поручение, кто останется рядом и какой ценой закончится эта история. Языковую ошибку можно исправить; сюжетный поступок останется в журнале.'
  ],'assets/first-act/diner.webp','Стол в кафе Джо')
 ];
}
