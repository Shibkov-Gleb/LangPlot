import{batch}from'./german-intensive-batch.mjs';const b=batch('a1');
b.drills(`
x7.die-ordnung|Die Karten sind in Ordnung.|С карточками всё в порядке.|Ordnung|В учебном учреждении проверка закончена: ошибок в карточках нет.|Schule;Straße
v18.12|Bitte lies die erste Seite.|Пожалуйста, прочитай первую страницу.|Seite|В учебной книге нужно прочитать страницу, а не номер дома.|Frage;Adresse
v09.01|Das Haus hat zwei Wohnungen.|В доме две квартиры.|Haus|В учебном описании называют целое жилое здание, состоящее из нескольких квартир.|Zimmer;Fenster
v09.02|Unsere Wohnung hat eine Küche.|В нашей квартире есть кухня.|Wohnung|В учебном описании семья занимает отдельную квартиру внутри дома.|Treppe;Lampe
v10.03|Das Bett steht am Fenster.|Кровать стоит у окна.|Bett|В учебной комнате у окна стоит предмет мебели для сна.|Regal;Bild
v03.18|Mein Onkel ist der Bruder meiner Mutter.|Мой дядя — брат моей мамы.|Onkel|В учебном альбоме мужчина — мамин брат, а не её муж или отец.|Vater;Großvater
x34.werden|Morgen werde ich zwanzig.|Завтра мне исполнится двадцать.|werde|В учебном сообщении человек говорит, сколько лет ему исполнится в день рождения.|wohne;lerne
v22.18|Das Buch ist interessant.|Книга интересная.|interessant|В учебной сцене книга увлекает читателя. Речь о содержании, а не о трудности текста.|leicht;schwierig
v22.20|Diese Frage ist leicht.|Этот вопрос лёгкий.|leicht|В учебной сцене на вопрос просто ответить; он не вызывает затруднений.|schwierig;fremd
v22.21|Diese Frage ist schwierig.|Этот вопрос сложный.|schwierig|В учебной сцене вопрос вызывает затруднения, ответ пока неясен.|leicht;frei
v25.15|Ich weiß es nicht.|Я этого не знаю.|weiß|В учебном разговоре человек не располагает нужной информацией.|sehe;höre
v25.25|Ich gebe Emre den Schlüssel.|Я даю Эмре ключ.|gebe|В учебной комнате ключ передают от себя другому человеку.|nehme;lese
v25.26|Ich nehme das Buch.|Я беру книгу.|nehme|В учебной комнате человек забирает книгу со стола себе.|gebe;lese
v25.29|Wir bringen das Heft.|Мы приносим тетрадь.|bringen|В учебной сцене друзья должны доставить тетрадь к месту встречи, а не читать её.|lesen;öffnen
v08.15|Heute koche ich für uns.|Сегодня я готовлю для нас.|koche|В учебной кухне человек делает еду для друзей.|putze;lerne
v08.16|Ich putze heute das Bad.|Сегодня я убираю ванную.|putze|В учебной квартире ванная грязная, её нужно вымыть.|koche;lerne
v08.20|Ich ruhe mich kurz aus.|Я немного отдохну.|ruhe|В учебной сцене человек устал и делает перерыв. Восстановите глагол перед возвратным местоимением.|sehe;kenne
v07.12|Wir gehen jetzt, nicht später.|Мы идём сейчас, а не позже.|jetzt|В учебной сцене нужно отправиться немедленно, без ожидания.|gestern;morgen
v07.13|Ich antworte später, nach dem Kurs.|Я отвечу позже, после занятий.|später|В учебном разговоре ответ откладывают на время после текущего занятия.|jetzt;gestern
v07.15|Es ist schon spät.|Уже поздно.|spät|В учебной сцене вечер заканчивается, время близко к ночи.|früh;frei
v06.29|Welches Datum steht auf der Karte?|Какая дата стоит на карточке?|Datum|В учебном журнале нужно проверить день, месяц и год одной записи.|Alter;Haus
x53.puenktlich|Wir sind pünktlich, genau um neun.|Мы вовремя, ровно в девять.|pünktlich|В учебной сцене друзья пришли точно к назначенному времени.|spät;früh
v11.22|Die Suppe ist noch heiß.|Суп ещё горячий.|Suppe|В учебной кухне в глубокой тарелке жидкое горячее блюдо.|Milch;Banane
v12.17|Ich bin hungrig und möchte essen.|Я голоден и хочу есть.|hungrig|В учебном кафе человек хочет поесть, а не утолить жажду.|durstig;müde
v12.18|Bist du durstig? Hier ist Wasser.|Хочешь пить? Вот вода.|durstig|В учебном кафе человеку нужен напиток, а не еда.|hungrig;krank
x58.hinten|Die Küche ist hinten, nicht vorne.|Кухня сзади, а не спереди.|hinten|В учебном кафе кухню ищут в дальней задней части помещения.|vorne;draußen
x61.die-aufgabe-n|Diese Aufgabe ist noch nicht fertig.|Это задание ещё не закончено.|Aufgabe|В учебной школе нужно доделать порученную работу.|Adresse;Münze
v13.16|Das Buch ist mir zu teuer.|Книга для меня слишком дорогая.|teuer|В учебном магазине цена книги выше доступного бюджета.|billig;groß
v13.18|Wir verkaufen unser altes Fahrrad.|Мы продаём наш старый велосипед.|verkaufen|В учебном объявлении владельцы отдают велосипед другому человеку за деньги.|kaufen;bezahlen
v13.21|Der Laden ist heute geöffnet.|Магазин сегодня открыт.|geöffnet|В учебном городе внутрь магазина можно зайти и сделать покупку.|geschlossen;kaputt
v14.11|Ein Schuh fehlt.|Одного ботинка не хватает.|Schuh|В учебной прихожей из пары обуви остался один предмет.|Hut;Mantel
v14.14|Welche Größe brauchst du?|Какой размер тебе нужен?|Größe|В учебном магазине продавец уточняет размер одежды, а не цену.|Farbe;Nummer
v14.17|Das Hemd ist schwarz.|Рубашка чёрная.|schwarz|В учебной гардеробной нужна рубашка чёрного цвета, не белого и не синего.|weiß;blau
v15.09|Die Apotheke ist neben dem Bahnhof.|Аптека рядом с вокзалом.|Apotheke|В учебном городе за лекарством идут в специализированное место.|Bank;Post
v15.12|Wir schlafen heute im Hotel.|Сегодня мы ночуем в гостинице.|Hotel|В учебной поездке платят за номер для ночлега.|Rathaus;Restaurant
v16.02|Der Zug fährt nach Berlin.|Поезд идёт в Берлин.|Zug|В учебном расписании транспорт едет по железнодорожным путям.|Bus;Fahrrad
v16.19|Wir fahren mit dem Bus.|Мы едем на автобусе.|fahren|В учебной поездке друзья перемещаются в транспорте, а не идут пешком.|gehen;laufen
v17.09|Mein Koffer ist noch im Zimmer.|Мой чемодан ещё в номере.|Koffer|В учебной поездке вещи собраны в большой прямоугольный багаж с ручкой.|Schlüssel;Reisepass
x73.die-auskunft-e|Ich brauche eine Auskunft über die Abfahrt.|Мне нужна справка об отправлении.|Auskunft|В учебном разговоре просят сведения о времени отправления, а не билет.|Fahrkarte;Quittung
v17.19|Ist dieses Zimmer noch frei?|Этот номер ещё свободен?|frei|В учебной гостинице спрашивают, не занят ли номер другим гостем.|besetzt;kaputt
v27.22|Lena ist bei Sofia.|Лена у Софии.|bei|В учебной сцене Лена находится в гостях у Софии, а не идёт к ней.|zu;aus
x77.mitnehmen|Darf ich die Tasche mitnehmen?|Можно мне взять сумку с собой?|mitnehmen|В учебной сцене человек уходит и хочет забрать свою сумку вместе с собой.|abholen;zeigen
x77.der-ort-e|Ist das der richtige Ort?|Это нужное место?|Ort|В учебной поездке проверяют, туда ли пришли на встречу.|Tag;Name
v23.14|Im Wald stehen viele Bäume.|В лесу много деревьев.|Wald|В учебном походе человек находится среди множества деревьев, не на открытой горе.|See;Berg
v23.16|Wir schwimmen im See.|Мы плаваем в озере.|See|В учебной поездке плавают в большом водоёме со всех сторон окружённом сушей.|Fluss;Meer
v23.17|Ist das Tier noch klein?|Это животное ещё маленькое?|Tier|В учебной книге нужно общее название для собаки, кошки или лошади.|Baum;Blume
v21.04|Mein linkes Auge tut weh.|У меня болит левый глаз.|Auge|В учебном разговоре человек показывает на орган зрения.|Ohr;Bein
v21.07|Bitte öffne den Mund.|Пожалуйста, открой рот.|Mund|В учебном осмотре стоматологу нужно увидеть зубы.|Arm;Fuß
v21.09|Ein Haar liegt auf dem Tisch.|На столе лежит волос.|Haar|В учебной комнате на стол упал один волос с головы.|Zahn;Ohr
v21.17|Ich bin wieder gesund.|Я снова здоров.|gesund|В учебном сообщении человек выздоровел, болезнь прошла.|krank;müde
v21.18|Lena ist müde und möchte schlafen.|Лена устала и хочет спать.|müde|В учебном разговоре после долгого дня хочется спать.|hungrig;durstig
v24.03|Welche Nummer hat dein Zimmer?|Какой номер у твоей комнаты?|Nummer|В учебной гостинице спрашивают числовое обозначение комнаты.|Farbe;Größe
v24.12|Der Bildschirm bleibt dunkel.|Экран остаётся тёмным.|Bildschirm|В учебном офисе изображение на экране компьютера не появляется.|Handy;Telefon
x88.der-text-e|Diesen Text lese ich später.|Этот текст я прочитаю позже.|Text|В учебном письме нужно название связного написанного материала, не одного знака.|Nummer;Adresse
v24.13|Ich schreibe mit der Tastatur.|Я печатаю на клавиатуре.|Tastatur|В учебном офисе речь об устройстве с рядами клавиш для набора текста.|Maus;Bildschirm
v24.14|Die Maus liegt rechts neben dem Computer.|Мышь лежит справа от компьютера.|Maus|В учебном офисе указателем управляют небольшим устройством под ладонью.|Tastatur;Nachricht
v29.03|Ich möchte kommen, aber ich habe keine Zeit.|Я хочу прийти, но у меня нет времени.|aber|В учебном разговоре второе обстоятельство мешает выполнить желание из первого.|und;oder
v29.08|Ich habe nur zwei Karten, nicht drei.|У меня только две карточки, а не три.|nur|В учебном разговоре подчёркивают ограниченное число карточек.|auch;noch
v29.09|Das Buch ist sehr interessant.|Книга очень интересная.|sehr|В учебном отзыве интерес к книге выражен сильно, а не умеренно.|ziemlich;ein bisschen
v29.11|Die Tasche ist ziemlich schwer.|Сумка довольно тяжёлая.|ziemlich|В учебном разговоре тяжесть заметная, но говорящий не усиливает её до «очень».|sehr;gar nicht
v30.01|Die Party beginnt um sieben.|Вечеринка начинается в семь.|Party|В учебном приглашении друзья собираются вместе повеселиться.|Arbeit;Prüfung
v30.10|Wir gratulieren Lena zum Geburtstag.|Мы поздравляем Лену с днём рождения.|gratulieren|В учебном сообщении выражают поздравление с праздником.|helfen;fragen
v19.09|Der Fahrer wartet im Bus.|Водитель ждёт в автобусе.|Fahrer|В учебной поездке транспортом управляет человек за рулём.|Lehrer;Koch
v19.10|Der Koch arbeitet in der Küche.|Повар работает на кухне.|Koch|В учебном ресторане сотрудник профессионально готовит еду.|Fahrer;Ingenieur
v19.11|Der Ingenieur prüft die Maschine.|Инженер проверяет машину.|Ingenieur|В учебной мастерской специалист занимается техническими расчётами и устройствами.|Koch;Kellner
v19.17|Ich bekomme zwölf Euro pro Stunde.|Я получаю двенадцать евро в час.|pro|В учебном объявлении оплату начисляют за каждый отработанный час.|seit;nach
v19.18|Emre ist beschäftigt und hat keine Zeit.|Эмре занят, и у него нет времени.|beschäftigt|В учебном разговоре человек уже занят делом и сейчас не может помочь.|frei;fertig
x96.der-raum-ae-e|In diesem Raum stehen zwei Tische.|В этом помещении стоят два стола.|Raum|В учебном офисе называют отдельное помещение, не всё здание.|Haus;Ort
v26.01|Wem gehört diese Sache?|Кому принадлежит эта вещь?|Sache|В учебной комнате нашли предмет; нужно общее слово «вещь».|Frage;Zeit
v26.02|Mein Handy ist neu.|Мой телефон новый.|neu|В учебном разговоре телефон только что приобрели, раньше им не пользовались.|alt;kaputt
v26.08|Bitte nicht so schnell. Ich verstehe dich nicht.|Пожалуйста, не так быстро. Я тебя не понимаю.|schnell|В учебном разговоре собеседник говорит слишком быстро, темп нужно снизить.|langsam;leise
v26.09|Lies bitte langsam, Wort für Wort.|Читай, пожалуйста, медленно, слово за словом.|langsam|В учебном разговоре просят снизить темп чтения.|schnell;laut
v26.10|Diese Nummer ist richtig.|Этот номер правильный.|richtig|В учебном журнале номер совпадает с подтверждённой записью.|falsch;kaputt
x97.die-maschine-n|Diese Maschine funktioniert nicht.|Эта машина не работает.|Maschine|В учебной мастерской вышло из строя механическое устройство, не весь завод.|Firma;Schule
v26.13|Bist du schon fertig?|Ты уже закончил?|fertig|В учебном разговоре нужно узнать, завершена ли работа собеседника.|beschäftigt;krank
v26.17|Bitte öffne die Tür.|Пожалуйста, открой дверь.|öffne|В учебной комнате дверь закрыта, человек хочет войти.|schließe;nimm
x101.fremd|Diese Stadt ist mir noch fremd.|Этот город мне ещё незнаком.|fremd|В учебной поездке человек впервые в городе и пока его не знает.|bekannt;klar
x101.bekannt|Diese Stimme ist mir bekannt.|Этот голос мне знаком.|bekannt|В учебном разговоре человек узнал голос, который слышал раньше.|fremd;neu
x103.der-schluss-sg|Am Schluss lesen wir die Namen noch einmal.|В конце мы ещё раз прочитаем имена.|Schluss|В учебном порядке действий проверка имён стоит в конце, не в начале.|Anfang;Ort
x105.die-aussage-n|Das ist meine Aussage, nicht Emres.|Это мои показания, а не Эмре.|Aussage|В учебной сцене человек отделяет своё официальное изложение фактов от чужого.|Prüfung;Adresse
x105.das-thema-themen|Über dieses Thema sprechen wir morgen.|Об этой теме поговорим завтра.|Thema|В учебном разговоре обозначают предмет обсуждения в целом.|Datum;Alter
x107.die-pruefung|Die Prüfung beginnt um zehn.|Экзамен начинается в десять.|Prüfung|В учебной школе назначена проверка знаний с результатом.|Pause;Party
x107.drucken|Kannst du diesen Text drucken?|Можешь напечатать этот текст на принтере?|drucken|В учебном офисе готовый файл нужно получить на бумаге.|lesen;schreiben
x107.der-drucker|Der Drucker hat kein Papier mehr.|В принтере больше нет бумаги.|Drucker|В учебном офисе закончилась бумага в устройстве для печати.|Bildschirm;Computer
`);
