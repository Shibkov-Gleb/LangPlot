import{read,lemma}from'./german-intensive-data.mjs';import{addPractice}from'./german-intensive-authoring.mjs';
const root='content/editorial/de-a1-v4/',words=[...read(root+'vocabulary.json'),...read(root+'supplements.json')];
const rows=`
v16.14|Wir gehen rechts, nicht links.|Мы идём направо, не налево.|rechts|На учебной схеме стрелка вправо; соседний левый проход закрыт.|geradeaus;links
v16.16|Die Schule ist nah.|Школа близко.|nah|На учебной схеме до школы всего две минуты пешком.|weit;spät
v16.18|Ich möchte zu Fuß gehen.|Я хочу пойти пешком.|zu Fuß gehen|В учебной сцене транспорта не берут: весь путь пройдут своими ногами.|mit dem Bus fahren;Fahrrad fahren
v16.20|Wann kommen wir an?|Когда мы приедем?|kommen|В учебной поездке нужно узнать время прибытия, а не отъезда.|fahren;warten
v16.15|Wir gehen geradeaus.|Мы идём прямо.|geradeaus|На учебной схеме маршрут продолжается прямо, без поворотов.|links;rechts
v16.21|Wann fährt der Zug ab?|Когда отправляется поезд?|ab|В учебном расписании уточните отъезд поезда с вокзала.|an;mit
v17.02|Die Reise ist nicht für mich.|Поездка не для меня.|Reise|В учебном письме предлагают поездку, а человек её не заказывал.|Reservierung;Rezeption
v17.03|Der Tourist möchte ein Foto machen.|Турист хочет сделать фотографию.|Tourist|В учебной сцене гость приехал смотреть город, а не работать в отеле.|Lehrer;Koch
v17.12|Ist das Meer wirklich hier?|Море действительно здесь?|Meer|В учебном объявлении нарисован морской берег. Нужно проверить, есть ли рядом море.|Hotel;Gepäck
v17.06|Ich möchte meine Reservierung prüfen.|Я хочу проверить своё бронирование.|Reservierung|В учебной сцене номер уже забронирован. Нужно проверить запись о нём, а не чужих гостей.|Rezeption;Reise
v27.02|Hier ist die Schule. Dort ist das Hotel.|Здесь школа. Там отель.|Dort|В учебном плане отель находится дальше от говорящего, школа прямо рядом.|Hier;Drinnen
v27.03|Ich bin heute zu Hause.|Сегодня я дома.|zu Hause|В учебной сцене человек весь день находится в своём жилье, никуда не идёт.|nach Hause;draußen
v27.04|Ich möchte nach Hause.|Я хочу домой.|nach Hause|В учебной сцене человек устал и хочет вернуться в своё жильё.|zu Hause;oben
v27.05|Wir warten drinnen.|Мы ждём внутри.|drinnen|В учебной сцене холодно: группу пригласили ждать внутри здания.|draußen;oben
v27.07|Das Zimmer ist oben.|Комната наверху.|oben|В учебном отеле к комнате нужно подняться на этаж выше.|unten;draußen
v27.08|Die Rezeption ist unten.|Стойка регистрации внизу.|unten|В учебном отеле от комнаты к стойке регистрации нужно спуститься.|oben;drinnen
v27.09|Wir warten in der Schule.|Мы ждём в школе.|in|В учебной сцене друзья находятся внутри школьного здания, а не перед ним.|vor;hinter
x:eingang|Ist das der Eingang?|Это вход?|Eingang|В учебной схеме стрелка ведёт внутрь здания; вы хотите войти.|Ausgang;Aufzug
v27.06|Die Gäste warten draußen.|Гости ждут снаружи.|draußen|В учебной сцене гости остаются на улице, не заходят в отель.|drinnen;oben
v27.10|Die Karte liegt auf dem Tisch.|Карточка лежит на столе.|auf|В учебной комнате карточка лежит сверху на столешнице.|unter;hinter
v27.15|Die Tasche steht zwischen zwei Stühlen.|Сумка стоит между двумя стульями.|zwischen|В учебной комнате стулья по обе стороны от сумки.|unter;auf
v27.17|Ich gehe nicht ohne Lena.|Я не пойду без Лены.|ohne|В учебной сцене человек согласен идти только в сопровождении Лены.|mit;für
v27.18|Diese Kopie ist für mich.|Эта копия для меня.|für|В учебной сцене обозначьте получателя копии, а не её источник.|von;ohne
x:ausgang|Wir gehen zum Ausgang.|Мы идём к выходу.|Ausgang|В учебной сцене друзья закончили разговор и выходят из здания.|Eingang;Aufzug
x:laut|Bitte nicht so laut.|Пожалуйста, не так громко.|laut|В учебной сцене собеседник повысил голос, вы просите говорить тише.|leise;ruhig
v27.12|Der Stuhl steht neben dem Tisch.|Стул стоит рядом со столом.|neben|В учебной комнате стул стоит сбоку от стола, не под ним и не на нём.|unter;auf
v27.16|Ich warte mit Lena.|Я жду вместе с Леной.|mit|В учебной сцене Лена и говорящий ждут вместе.|ohne;für
v27.19|Emre kommt aus der Türkei.|Эмре из Турции.|aus|Назовите страну происхождения Эмре, а не цель его следующей поездки.|nach;zu
v27.21|Die Kopie ist von Lena.|Копия от Лены.|von|В учебной сцене копию передала Лена; речь об источнике, не получателе.|für;ohne
v20.03|Heute machen wir keinen Sport.|Сегодня мы не занимаемся спортом.|Sport|В учебном расписании отменены все физические тренировки, не только один вид игры.|Film;Unterricht
v20.05|Wir spielen Tennis.|Мы играем в теннис.|Tennis|В учебной сцене два игрока перебивают мяч ракетками через сетку.|Basketball;Fußball
v20.06|Emre spielt Basketball.|Эмре играет в баскетбол.|Basketball|Только учебная сцена: Эмре бросает мяч в кольцо.|Tennis;Fußball
x:glück|Viel Glück, Emre!|Удачи, Эмре!|Glück|В учебной сцене Эмре начинает игру. Пожелайте ему удачи.|Wasser;Sport
v20.09|Wir möchten Fahrrad fahren.|Мы хотим покататься на велосипеде.|Fahrrad fahren|В учебной сцене друзья выбирают велосипедную прогулку.|zu Fuß gehen;schwimmen
v20.10|Möchtest du tanzen?|Хочешь потанцевать?|tanzen|В учебной сцене включили музыку. Пригласите друга двигаться под неё вместе с вами.|singen;lesen
v20.11|Kannst du dieses Lied singen?|Ты можешь спеть эту песню?|singen|В учебной сцене нужно исполнить мелодию голосом, не на инструменте.|tanzen;schreiben
v20.12|Die Musik ist zu laut.|Музыка слишком громкая.|Musik|В учебной сцене из колонок громко звучат мелодии, мешая разговору.|Gitarre;Einladung
v20.13|Ich kenne dieses Lied.|Я знаю эту песню.|Lied|В учебной сцене знакома конкретная песня, которую сейчас поют.|Klavier;Spiel
v20.14|Emre spielt Gitarre.|Эмре играет на гитаре.|Gitarre|Только учебная сцена: Эмре держит струнный инструмент и перебирает струны.|Klavier;Fußball
v20.15|Lena spielt Klavier.|Лена играет на пианино.|Klavier|Только учебная сцена: Лена играет на большом инструменте с чёрными и белыми клавишами.|Gitarre;Tennis
v20.16|Der Film beginnt gleich.|Фильм скоро начнётся.|Film|В учебной сцене зрители сидят в кинотеатре и ждут сеанс.|Sport;Brief
v20.17|Ist das Spiel schon zu Ende?|Игра уже закончилась?|Spiel|В учебной сцене друзья играют в настольную игру. Нужно узнать, закончилась ли партия.|Lied;Foto
v20.18|Wir möchten zusammen spielen.|Мы хотим поиграть вместе.|spielen|В учебной сцене друзья выбрали настольную игру и хотят начать партию.|singen;tanzen
x:ende|Das ist noch nicht das Ende.|Это ещё не конец.|Ende|В учебной сцене рассказ не закончен; есть продолжение.|Spiel;Lied
x:erlauben|Können Sie das erlauben?|Вы можете это разрешить?|erlauben|В учебной сцене нужно официальное разрешение на действие.|verbieten;fragen
x:leise|Wir sprechen leise.|Мы говорим тихо.|leise|В учебной сцене рядом отдыхают: друзья специально понизили голос.|laut;schnell
x:papiere|Die Papiere bleiben bei mir.|Документы останутся у меня.|Papiere|В учебной сцене говорящий сохраняет все свои документы, а не только паспорт.|Kleider;Spiele
x:verboten|Das ist hier verboten.|Здесь это запрещено.|verboten|В учебной сцене правила прямо запрещают действие.|erlaubt;frei
v20.20|Ich möchte ein Buch lesen.|Я хочу почитать книгу.|ein Buch lesen|В учебной сцене вместо музыки человек выбирает чтение книги.|ein Foto machen;Freunde treffen
v20.21|Kann ich ein Foto machen?|Можно сделать фотографию?|ein Foto machen|В учебной сцене вы спрашиваете разрешение сфотографировать предмет.|ein Buch lesen;Fußball spielen
v20.22|Wir möchten Freunde treffen.|Мы хотим встретиться с друзьями.|Freunde treffen|В учебной сцене цель выходного — встреча с друзьями, а не тихое чтение дома.|ein Buch lesen;Fahrrad fahren
v23.01|Wie ist das Wetter heute?|Какая сегодня погода?|Wetter|В учебной сцене нужно решить, брать ли зонт и тёплую куртку.|Spiel;Fest
v23.02|Die Sonne ist wieder da.|Солнце снова выглянуло.|Sonne|В учебном описании тучи разошлись и стало солнечно.|Wolke;Blume
v23.04|Hier liegt noch Schnee.|Здесь ещё лежит снег.|Schnee|В учебном описании на земле белый снег, который ещё не растаял.|Regen;Wind
v23.05|Der Wind ist heute stark.|Ветер сегодня сильный.|Wind|В учебном описании ветки гнутся от движения воздуха.|Schnee;Regen
v23.08|Heute ist es kühl.|Сегодня прохладно.|kühl|В учебном описании не жара и не мороз; нужна лёгкая куртка.|heiß;warm
v23.13|Die Blume ist für Lena.|Цветок для Лены.|Blume|Только учебная сцена: Лене дарят один срезанный цветок.|Pflanze;Sonne
v23.20|Der Vogel ist im Baum.|Птица на дереве.|Vogel|В учебном описании на ветке сидит птица с крыльями и клювом.|Hund;Pferd
v23.21|Das Pferd steht dort.|Лошадь стоит там.|Pferd|В учебном описании человек показывает лошадь, на которой можно ехать верхом.|Schaf;Huhn
v23.22|Ist das eine Kuh?|Это корова?|Kuh|В учебном описании нужно назвать крупное фермерское животное, дающее молоко.|Katze;Blume
v21.01|Mein ganzer Körper ist müde.|У меня устало всё тело.|Körper|В учебной сцене устало всё тело, а не только голова или рука.|Kopf;Arm
v21.02|Mein Kopf tut weh.|У меня болит голова.|Kopf|В учебном разговоре человек показывает на голову, а не на спину.|Arm;Fuß
v21.05|Tut dein Ohr weh?|У тебя болит ухо?|Ohr|В учебном разговоре неприятные ощущения в ухе: стало больно слушать.|Auge;Bein
v21.06|Meine Nase ist frei.|У меня не заложен нос.|Nase|В учебном разговоре человек может свободно дышать носом.|Hand;Zunge
v21.08|Dieser Zahn tut weh.|Этот зуб болит.|Zahn|В учебной сцене пациент показывает один больной зуб стоматологу.|Kopf;Hals
x:tun|Was kann ich für dich tun?|Что я могу для тебя сделать?|tun|В учебном разговоре вы предлагаете помощь, не называя конкретное действие.|sehen;bleiben
v21.11|Mein Arm ist wieder gesund.|Моя рука снова здорова.|Arm|В учебной сцене зажила рука от плеча до кисти, не нога.|Fuß;Rücken
v21.12|Tut dein Bein noch weh?|У тебя ещё болит нога?|Bein|В учебной сцене боль выше колена мешала ходить.|Fuß;Arm
v21.13|Mein Fuß tut nicht mehr weh.|Стопа больше не болит.|Fuß|В учебной сцене человек показывает на ступню в обуви.|Arm;Rücken
v21.14|Tut dein Rücken weh?|У тебя болит спина?|Rücken|В учебной сцене тяжёлая сумка вызвала боль в спине.|Bauch;Zahn
v21.15|Mein Bauch tut weh.|У меня болит живот.|Bauch|В учебной сцене после еды неприятные ощущения в животе, не в спине.|Rücken;Kopf
v21.16|Ich bin heute krank.|Сегодня я болен.|krank|В учебной сцене человек заболел и не может прийти на занятия.|gesund;fertig
v21.19|Ich habe Kopfschmerzen.|У меня болит голова.|Kopfschmerzen|В учебном сообщении нужно назвать головную боль, а не кашель или насморк.|Husten;Schnupfen
v21.21|Der Schmerz ist noch da.|Боль ещё не прошла.|Schmerz|В учебной сцене человек по-прежнему ощущает боль, хотя уже отдохнул.|Husten;Schnupfen
`.trim().split('\n');
for(const row of rows){const[k,de,ru,a,c,w]=row.split('|'),key=k.startsWith('x:')?words.find(x=>lemma(x.title)===k.slice(2))?.key:'de.a1.'+k;if(!key)throw Error(k);addPractice('a1',key,de,ru,a,'Вспомните, какое знакомое выражение передаёт нужный смысл. Для места и направления проследите, где находится человек и куда он движется.',{caption:c,wrong:w.split(';')});}
