import{read,write,lemma}from'./german-intensive-data.mjs';import{addPractice}from'./german-intensive-authoring.mjs';
const root='content/editorial/de-a1-v4/';
// 'Liebe Lena' is an address adjective, not an occurrence of the verb lieben.
write(root+'supplements.json',read(root+'supplements.json').filter(w=>w.key!=='de.a1.x94.lieben'));
const words=[...read(root+'vocabulary.json'),...read(root+'supplements.json')];
const rows=`
v24.02|Ich habe mein Handy nicht dabei.|У меня с собой нет мобильного телефона.|Handy|В учебной сцене человеку негде прочитать SMS: мобильник остался дома.|Passwort;Heft
v24.05|Ist die Webseite von der Schule?|Это сайт школы?|Webseite|В учебной сцене проверяют страницу в интернете, не бумажный документ.|Briefmarke;Nachricht
v24.09|Der erste Buchstabe fehlt.|Первой буквы не хватает.|Buchstabe|В учебной копии имени Artjom пропущено A. Назовите одну букву.|Satz;Brief
v24.10|Ich brauche eine Briefmarke.|Мне нужна почтовая марка.|Briefmarke|В учебной сцене бумажное письмо отправят обычной почтой. На конверте нужна марка.|Nachricht;Telefonnummer
v24.15|Ich kenne mein Passwort nicht mehr.|Я больше не помню свой пароль.|Passwort|В учебной сцене вход в учётную запись закрыт: забыта секретная комбинация.|Handy;Formular
v24.16|Kann ich dich morgen anrufen?|Можно я завтра тебе позвоню?|anrufen|В учебной сцене планируется голосовой звонок, не письмо.|besuchen;schreiben
v24.18|Wann kann ich die Kopie bekommen?|Когда я могу получить копию?|bekommen|В учебной сцене копию ещё не выдали. Вы уточняете получение.|schreiben;finden
v24.19|Ich bin gerade nicht online.|Я сейчас не в сети.|online|В учебной сцене человек сообщает, что временно не подключён к интернету.|fertig;krank
v29.01|Lena und Emre warten hier.|Лена и Эмре ждут здесь.|und|В учебной сцене ждут оба друга вместе; соедините два имени.|oder;aber
v29.04|Ich bleibe hier, weil ich müde bin.|Я останусь здесь, потому что устал.|weil|В учебной сцене вторая часть объясняет причину; глагол уже стоит в конце.|denn;aber
v29.06|Zuerst lesen wir. Dann sprechen wir.|Сначала читаем. Потом говорим.|Zuerst|В учебной сцене чтение должно предшествовать обсуждению, не наоборот.|Danach;Später
v29.07|Lena kommt auch mit.|Лена тоже идёт с нами.|auch|В учебной сцене Эмре уже согласился идти; Лена присоединяется к нему.|nur;nie
v29.10|Ist das wirklich deine Karte?|Это действительно твоя карточка?|wirklich|В учебной сцене вы удивлены и хотите удостовериться, что карточка точно принадлежит собеседнику.|gern;nie
v29.14|Ich möchte weniger Reis.|Я хочу меньше риса.|weniger|В учебном заказе порцию нужно уменьшить, не увеличить.|mehr;viel
v29.15|Wir gehen zusammen.|Мы идём вместе.|zusammen|В учебной сцене никто не уходит один: друзья идут одной группой.|allein;weniger
v29.17|Vielleicht kommt Lena später.|Возможно, Лена придёт позже.|Vielleicht|В учебной сцене говорящий не уверен в приходе Лены.|Immer;Nie
v29.18|Leider kann ich heute nicht kommen.|К сожалению, я сегодня не могу прийти.|Leider|В учебном сообщении человек сожалеет об отмене визита.|Gern;Natürlich
v29.19|Ich lese gern.|Я люблю читать.|gern|В учебном разговоре чтение доставляет удовольствие; речь не о частоте.|oft;immer
v29.20|Diese Frage ist besonders wichtig.|Этот вопрос особенно важен.|besonders|В учебном разговоре один вопрос выделяют как более важный, чем остальные.|weniger;nie
x:wenig|Heute habe ich wenig Zeit.|Сегодня у меня мало времени.|wenig|В учебной сцене времени совсем немного, не много и не достаточно.|viel;mehr
x:möglich|Ist ein anderer Termin möglich?|Возможна другая дата встречи?|möglich|В учебной сцене назначенное время не подходит. Вы уточняете возможность замены.|fertig;kaputt
x:vorsicht|Bitte mit Vorsicht.|Пожалуйста, осторожно.|Vorsicht|В учебной сцене несут хрупкую вещь. Попросите действовать осторожно.|Glück;Hilfe
v30.05|Wir feiern Weihnachten zusammen.|Мы празднуем Рождество вместе.|Weihnachten|В учебном календаре речь о рождественском празднике в декабре.|Ostern;Neujahr
v30.06|Ist Ostern dieses Jahr im April?|В этом году Пасха в апреле?|Ostern|В учебном календаре проверяют дату весеннего пасхального праздника.|Weihnachten;Neujahr
v30.07|Wir treffen uns an Neujahr.|Мы встретимся в Новый год.|Neujahr|В учебном плане встреча первого января.|Weihnachten;Ostern
v30.08|Ich möchte Lena einladen.|Я хочу пригласить Лену.|einladen|В учебной сцене вы хотите позвать Лену в гости, не просто позвонить.|anrufen;besuchen
v30.12|Wann kann das Fest beginnen?|Когда может начаться праздник?|beginnen|В учебной сцене праздник ещё не начат. Нужно узнать время старта.|enden;aufhören
v30.13|Wann kann das Fest enden?|Когда может закончиться праздник?|enden|В учебной сцене нужно определить время окончания праздника.|beginnen;anfangen
v30.14|Ich komme morgen Abend.|Я приду завтра вечером.|morgen Abend|В учебном сообщении встреча на следующий день после сегодняшнего, вечером.|heute Abend;morgen früh
v30.15|Nächste Woche bin ich wieder hier.|На следующей неделе я снова буду здесь.|Nächste Woche|В учебном календаре человек вернётся не на текущей, а на следующей неделе.|Heute;Gestern
v30.16|Bis bald. Viele Grüße, Artjom.|До скорого. С наилучшими пожеланиями, Артём.|Viele Grüße|В учебном письме перед подписью нужна обычная дружеская завершающая формула.|Guten Morgen;Willkommen
v30.17|Liebe Lena, danke für deine Hilfe.|Дорогая Лена, спасибо за помощь.|Liebe|В учебном письме тепло обратитесь к подруге по имени; женский род.|Lieber;Lieben
v30.18|Danke für deine Hilfe.|Спасибо за твою помощь.|Hilfe|В учебной сцене друг помог разобраться с документом. Поблагодарите за помощь.|Einladung;Party
v30.19|Alles Gute zum Geburtstag, Emre!|Всего хорошего в день рождения, Эмре!|Alles Gute zum Geburtstag|Только учебная сцена: сегодня день рождения Эмре. Поздравьте его именно с этим праздником.|Guten Appetit;Gute Besserung
x:herzlich|Wir gratulieren dir herzlich.|Мы сердечно тебя поздравляем.|herzlich|В учебной поздравительной открытке подчеркните теплоту пожелания.|leider;vielleicht
v19.01|Was ist Ihr Beruf?|Кто Вы по профессии?|Beruf|В учебной анкете нужно узнать профессию, не текущее место работы.|Computer;Chef
v19.04|Für welche Firma arbeiten Sie?|В какой фирме Вы работаете?|Firma|В учебном разговоре спрашивают организацию-работодателя.|Besprechung;Pause
v19.05|Das ist mein Kollege.|Это мой коллега.|Kollege|В учебной сцене говорящий представляет человека, который работает вместе с ним.|Chef;Arzt
v19.06|Ich frage meinen Chef.|Я спрошу своего начальника.|Chef|В учебной сцене решение требует разрешения непосредственного руководителя.|Kollegen;Koch
v19.07|Ich brauche einen Arzt.|Мне нужен врач.|Arzt|В учебной сцене заболевшему человеку нужна медицинская помощь.|Koch;Fahrer
v19.08|Ich frage die Pflegekraft.|Я спрошу сотрудника по уходу.|Pflegekraft|В учебной больничной сцене вопрос адресован сотруднику, который ухаживает за пациентом.|Ärztin;Lehrerin
v19.14|Mein Computer ist kaputt.|Мой компьютер сломан.|Computer|В учебной сцене не включается рабочий компьютер на столе.|Telefon;Drucker
v19.15|Die Besprechung ist um zehn.|Совещание в десять.|Besprechung|В учебном офисе коллеги собираются обсудить рабочий вопрос.|Pause;Reise
v19.16|Wir machen jetzt eine Pause.|Мы сейчас сделаем перерыв.|Pause|В учебной сцене работу ненадолго прекращают, чтобы отдохнуть.|Besprechung;Unterschrift
v19.19|Ich möchte für heute aufhören.|Я хочу на сегодня закончить.|aufhören|В учебной сцене человек не хочет продолжать работу сегодня.|anfangen;beginnen
v26.06|Das Glas ist voll.|Стакан полный.|voll|В учебной сцене стакан налит до краёв.|leer;halb
v26.07|Das Glas ist leer.|Стакан пустой.|leer|В учебной сцене в стакане совсем не осталось воды.|voll;sauber
x:automatisch|Die Tür öffnet automatisch.|Дверь открывается автоматически.|automatisch|В учебной сцене дверь открылась сама при приближении человека, без нажатия на ручку.|langsam;leise
v26.18|Kannst du das Fenster schließen?|Ты можешь закрыть окно?|schließen|В учебной комнате дует. Попросите закрыть открытое окно.|öffnen;reparieren
v26.19|Kannst du die Flasche auf den Tisch stellen?|Ты можешь поставить бутылку на стол?|stellen|В учебной комнате бутылку нужно поставить вертикально, не положить набок.|legen;öffnen
v26.20|Ich möchte das Buch auf den Tisch legen.|Я хочу положить книгу на стол.|legen|В учебной комнате книгу кладут горизонтально на стол, не ставят вертикально.|stellen;schließen
x:früher|Früher war der Baum kleiner.|Раньше дерево было меньше.|Früher|В учебном альбоме сравнивают старый и сегодняшний снимки дерева.|Morgen;Später
x:blick|Mein Blick geht zur Tür.|Я смотрю на дверь.|Blick|В учебной сцене человек направляет взгляд на дверь.|Arm;Fuß
x:ergebnis|Das Ergebnis steht noch nicht fest.|Результат ещё не определён.|Ergebnis|В учебной сцене проверка ещё идёт, её итог неизвестен.|Thema;Formular
x:ausmachen|Kannst du das Licht ausmachen?|Ты можешь выключить свет?|ausmachen|В учебной сцене все уходят из комнаты. Попросите погасить свет.|reparieren;anmachen
x:empfänger|Wer ist der Empfänger dieses Briefs?|Кто получатель этого письма?|Empfänger|В учебной сцене нужно узнать, кому доставить письмо, а не кто его написал.|Fahrer;Lehrer
x:gültig|Ist die Karte noch gültig?|Карточка ещё действительна?|gültig|В учебной сцене проверяют, можно ли ещё пользоваться пропуском по его сроку действия.|neu;sauber
x:wunderbar|Das Bild ist wunderbar.|Картина замечательная.|wunderbar|В учебной сцене картина очень нравится говорящему, он хвалит её.|langweilig;schlecht
x:selbstständig|Ich möchte das selbstständig machen.|Я хочу сделать это самостоятельно.|selbstständig|В учебной сцене человек хочет выполнить работу сам, без подсказок за него.|zusammen;automatisch
`.trim().split('\n');
for(const row of rows){const[k,de,ru,a,c,w]=row.split('|'),key=k.startsWith('x:')?words.find(x=>lemma(x.title)===k.slice(2))?.key:'de.a1.'+k;if(!key)throw Error(k);addPractice('a1',key,de,ru,a,'Определите, что человек хочет сообщить или сделать. Вспомните выражение из сцены; сам сюжетный исход здесь не меняется.',{caption:c,wrong:w.split(';')});}
