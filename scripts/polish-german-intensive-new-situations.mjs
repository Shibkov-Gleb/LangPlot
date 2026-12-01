import{sheet}from'./german-intensive-drill-sheet.mjs';import{batch}from'./german-intensive-batch.mjs';
sheet('a1',`
x1.der-moment|Hallo. Einen Moment.|Здравствуйте. Одну минуту.|Moment|Name;Tag|В новой учебной встрече попросите собеседника немного подождать.
v01.21|Freut mich, Emre.|Рад знакомству, Эмре.|Freut mich|Guten Morgen;Auf Wiedersehen|В учебной встрече вы уже поздоровались. Теперь скажите, что рады знакомству.
v02.02|Lena ist mein Vorname.|Лена — моё имя.|Vorname|Familienname;Adresse|Новая учебная карточка: Лена — имя человека, не фамилия.
v02.03|Mein Familienname ist Voronov.|Моя фамилия Воронов.|Familienname|Vorname;Adresse|Нужно назвать фамилию, а не имя или адрес.
x7.ausfuellen|Bitte die Karte ausfüllen.|Пожалуйста, заполните карточку.|ausfüllen|lesen;schreiben|В новой учебной ситуации нужно внести данные в пустые поля карточки.
v28.05|Ein Buch. Es ist für Lena.|Книга. Она для Лены.|Es|Er;Sie|В немецком Buch среднего рода; выберите местоимение для него.
v04.19|Berlin ist eine Stadt.|Берлин — город.|Stadt|Straße;Frage|В новом примере речь о целом городе, а не улице.
x27.vermieten|Wir vermieten das Zimmer.|Мы сдаём комнату.|vermieten|mieten;kaufen|В учебном разговоре владельцы предлагают свою комнату другим людям за оплату.
x53.eilig|Habt ihr es eilig?|Вы торопитесь?|eilig|früh;spät|В новой учебной ситуации спросите о спешке, а не о времени суток.
v16.15|Zum Bahnhof gehen wir geradeaus.|К вокзалу мы идём прямо.|geradeaus|links;rechts|В новой схеме пути поворачивать пока не нужно.
v27.04|Fährst du nach Hause?|Ты едешь домой?|nach Hause|zu Hause;im Haus|В новой учебной поездке нужно назвать направление к своему дому.
v30.18|Danke für deinen Brief.|Спасибо за твоё письмо.|Danke|Bitte;Hallo|Поблагодарите за полученное письмо.
v30.17|Liebe Lena, danke für deine Hilfe.|Дорогая Лена, спасибо за твою помощь.|Liebe|Lieber;Liebes|Выберите форму обращения к Лене в личном письме.
v21.04|Mein linkes Auge tut weh.|Мой левый глаз болит.|Auge|Ohr;Gesicht|В учебной сцене болит один глаз, не ухо и не всё лицо.
v21.07|Bitte öffne den Mund.|Пожалуйста, открой рот.|Mund|Kopf;Körper|В учебной сцене собеседник просит открыть рот для осмотра.
`);
sheet('a2',`
x6.raten|Wenn ich es nicht weiß, muss ich raten.|Если я не знаю, мне приходится угадывать.|raten|essen;kochen|В новой ситуации точного знания нет. Нужно назвать попытку угадать.
v04.02|Ihre Freude ist groß: Heute sieht sie die Familie wieder.|Её радость велика: сегодня она снова увидит семью.|Freude|Angst;Frage|В учебном рассказе человек рад предстоящей встрече с семьёй.
v04.23|Das Kind beginnt zu weinen; seine Augen sind nass.|Ребёнок начинает плакать: его глаза мокрые.|weinen|kochen;essen|В новой учебной сцене нужно назвать плач, а не бытовое действие.
x29.die-ahnung-en|Er hat keine Ahnung. Er kann nur raten.|Он понятия не имеет. Он может только угадывать.|Ahnung|Tasse;Flasche|У человека нет представления об ответе.
v09.17|Die Tür ist aus Metall, nicht aus Holz.|Дверь из металла, не из дерева.|Metall|Stoff;Papier|В новой учебной сцене нужно назвать материал двери.
v29.10|Dieser Akku ist voll. Das Gerät kann wieder arbeiten.|Этот аккумулятор заряжен. Прибор снова может работать.|Akku|Bildschirm;Drucker|В новой учебной ситуации аккумулятор снова заряжен.
v05.20|Lena, ich möchte mich bei dir bedanken.|Лена, я хочу тебя поблагодарить.|bedanken|waschen;ärgern|В новой учебной ситуации человек выражает благодарность собеседнику.
x134.wach|Das Kind ist noch wach. Es schläft nicht.|Ребёнок ещё бодрствует. Он не спит.|wach|müde;krank|Выберите состояние бодрствования, а не усталость или болезнь.
`);
batch('a1').reviews(`
x1.der-moment|Einen Moment, bitte.|Одну минуту, пожалуйста.|Moment|Попросите собеседника немного подождать.|Name;Tag
v01.21|Freut mich, Sofia.|Рад знакомству, София.|Freut mich|Скажите, что рады знакомству.|Guten Morgen;Auf Wiedersehen
v02.02|Mein Vorname ist Artjom.|Моё имя Артём.|Vorname|Карточка с личным именем, не фамилией.|Familienname;Adresse
v02.03|Voronov ist mein Familienname.|Воронов — моя фамилия.|Familienname|Нужно название фамилии.|Vorname;Adresse
x7.ausfuellen|Bitte das Formular ausfüllen.|Пожалуйста, заполните бланк.|ausfüllen|Внесите данные в пустые поля.|lesen;schreiben
v28.05|Das Buch ist hier. Es ist für uns.|Книга здесь. Она для нас.|Es|Замените средний род Buch местоимением.|Er;Sie
x53.eilig|Ich habe es eilig.|Я тороплюсь.|eilig|Нужно назвать спешку.|früh;spät
v30.17|Liebe Sofia, vielen Dank.|Дорогая София, большое спасибо.|Liebe|Обращение к женщине в личном письме.|Lieber;Liebes
`);
