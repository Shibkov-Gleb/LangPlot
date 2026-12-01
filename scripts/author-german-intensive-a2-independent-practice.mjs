import{batch}from'./german-intensive-batch.mjs';const b=batch('a2');
b.drills(`
v01.19|Mein Lebenslauf ist hier.|Моё резюме здесь.|Lebenslauf|В учебной анкете перечислены основные этапы учёбы и работы человека.|Geburtstag;Pass
v01.23|Unsere Familie kommt aus Russland.|Наша семья родом из России.|kommt|В учебном разговоре называют происхождение семьи, а не отъезд из страны.|fährt;geht
x2.der-besuch-e|Danke für deinen Besuch.|Спасибо за твой визит.|Besuch|В учебном разговоре благодарят за то, что друг пришёл в гости.|Beruf;Geburtstag
x2.erzaehlen|Kannst du mir von deiner Familie erzählen?|Можешь рассказать мне о своей семье?|erzählen|В учебном разговоре просят устно рассказать о близких, не написать о них письмо.|schreiben;zeigen
v02.03|Das Enkelkind besucht seine Großmutter.|Внук навещает свою бабушку.|Enkelkind|В учебной семье ребёнок — сын дочери этой женщины.|Geschwister;Nachbar
v02.05|Mein Neffe ist der Sohn meiner Schwester.|Мой племянник — сын моей сестры.|Neffe|В учебной семье мужчина говорит о сыне своей сестры.|Bruder;Onkel
v02.06|Meine Nichte ist die Tochter meines Bruders.|Моя племянница — дочь моего брата.|Nichte|В учебной семье женщина говорит о дочери своего брата.|Schwester;Tante
v03.14|Der Verkäufer ist heute unfreundlich.|Продавец сегодня неприветлив.|unfreundlich|В учебном магазине продавец грубо отвечает и не здоровается.|freundlich;höflich
v03.17|Danke, dass du ehrlich bist.|Спасибо, что ты честен.|ehrlich|В учебном разговоре человек сказал правду, хотя мог скрыть ошибку.|fleißig;schüchtern
v03.19|Sie ist fleißig und arbeitet jeden Tag an dem Text.|Она усердна и каждый день работает над текстом.|fleißig|В учебном описании человек старательно трудится, не откладывая работу.|faul;ängstlich
v04.12|Vor dem Gespräch bin ich aufgeregt.|Перед разговором я волнуюсь.|aufgeregt|В учебной сцене перед важной встречей человек волнуется и не может спокойно сидеть.|entspannt;zufrieden
v04.17|Dieser Stuhl ist unbequem.|Этот стул неудобный.|unbequem|В учебной комнате на стуле трудно сидеть: он давит на спину.|bequem;praktisch
x11.wegen|Wir warten wegen Lena.|Мы ждём из-за Лены.|wegen|В учебной сцене причина задержки — Лена. Она ещё не готова.|mit;für
v04.24|Ich habe Angst vor dem Gespräch.|Я боюсь разговора.|vor|В учебной сцене человек боится предстоящей встречи. Дополните управление сочетания с Angst.|auf;über
v18.04|Ist mein Herz gesund?|Моё сердце здорово?|Herz|В учебном осмотре спрашивают об органе, который перекачивает кровь.|Kopf;Hand
v18.18|Ich kenne mein Gewicht.|Я знаю свой вес.|Gewicht|В учебном осмотре спрашивают о массе тела, измеренной в килограммах.|Alter;Geburtsort
v18.23|Ich möchte mich fit halten.|Я хочу поддерживать себя в форме.|fit|В учебном разговоре человек хочет сохранять хорошую физическую форму.|still;frei
v19.03|Der Patient wartet im Zimmer.|Пациент ждёт в комнате.|Patient|В учебном медучреждении человек пришёл, чтобы получить помощь врача.|Arzt;Lehrer
v19.04|Die Praxis ist heute geschlossen.|Врачебный кабинет сегодня закрыт.|Praxis|В учебном городе по этому адресу принимает врач; это не аптека и не школа.|Apotheke;Schule
x16.schriftlich|Kann ich die Antwort schriftlich bekommen?|Можно получить ответ письменно?|schriftlich|В учебном разговоре просят ответ на бумаге или в сообщении, а не устно.|mündlich;leise
v19.16|Die Wunde an meiner Hand tut weh.|Рана на моей руке болит.|Wunde|В учебном осмотре на коже виден болезненный порез.|Salbe;Haut
v19.21|Die Ärztin möchte mich untersuchen.|Врач хочет меня обследовать.|untersuchen|В учебном приёме врач хочет осмотреть человека, чтобы оценить его состояние.|besuchen;erkennen
v19.23|Ich habe mich am Bein verletzt.|Я повредил ногу.|verletzt|В учебном рассказе при падении пострадала нога.|erinnert;ausgeruht
x17.vorher|Ich lese die Frage vorher.|Я прочитаю вопрос заранее.|vorher|В учебном задании вопрос читают до начала ответа, а не после него.|später;morgen
v06.21|Der Mieter hat einen eigenen Schlüssel.|У арендатора есть собственный ключ.|Mieter|В учебном доме человек снимает жильё по договору, а не просто гостит.|Gast;Besitzer
v07.07|Das Kissen liegt auf dem Bett.|Подушка лежит на кровати.|Kissen|В учебной комнате на кровати лежит мягкая вещь под голову.|Bettlaken;Kleiderschrank
v07.11|Das Waschbecken ist im Bad.|Раковина находится в ванной.|Waschbecken|В учебной квартире руки моют в раковине.|Bügeleisen;Staubsauger
v07.14|Wir haben keinen Strom.|У нас нет электричества.|Strom|В учебной квартире не работают розетки и свет.|Hunger;Husten
v07.18|Das Bügeleisen ist noch heiß.|Утюг ещё горячий.|Bügeleisen|В учебной квартире прибором разглаживали рубашку.|Kühlschrank;Staubsauger
v07.19|Die Wäsche ist noch im Zimmer.|Бельё ещё в комнате.|Wäsche|В учебной квартире собрали одежду, которую нужно постирать.|Heizung;Miete
x24.bauen-baut|Wir bauen keine neue Maschine.|Мы не строим новую машину.|bauen|В учебной мастерской речь об изготовлении нового устройства из деталей.|mieten;waschen
x32.der-hunger-sg|Ich habe noch Hunger.|Я ещё голоден.|Hunger|В учебном кафе человеку не хватило еды, он хочет поесть ещё.|Durst;Fieber
x32.sauer|Die Zitrone schmeckt sauer.|Лимон на вкус кислый.|sauer|В учебной дегустации лимон кислый, не сладкий и не горький.|süß;bitter
x32.schmecken|Schmeckt dir die Suppe?|Тебе нравится суп на вкус?|Schmeckt|В учебном кафе спрашивают именно о вкусе блюда.|Passt;Fehlt
g11.2|Emre ist hier. Ich sehe ihn.|Эмре здесь. Я его вижу.|ihn|В учебной сцене местоимение заменяет имя мужчины как прямое дополнение после sehen.|ihm;er
v17.05|Das Schloss ist eine bekannte Sehenswürdigkeit.|Дворец — известная достопримечательность.|Sehenswürdigkeit|В учебной поездке старинное здание стоит осмотреть туристам.|Versicherung;Bordkarte
x59.ansehen|Ich möchte mir das Schloss ansehen.|Я хочу осмотреть дворец.|ansehen|В учебной поездке человек хочет рассмотреть достопримечательность.|umtauschen;einfrieren
v17.13|Ich prüfe vor der Reise meine Versicherung.|Перед поездкой я проверяю свою страховку.|Versicherung|В учебной поездке уточняют защиту от определённых расходов при страховом случае.|Verabredung;Verbindung
v17.16|Wir übernachten in einer kleinen Pension.|Мы ночуем в небольшом пансионе.|Pension|В учебной поездке выбирают небольшую частную гостиницу.|Jugendherberge;Werkstatt
v17.17|Die Jugendherberge hat ein Zimmer für sechs Personen.|В молодёжной гостинице есть комната на шестерых.|Jugendherberge|В учебной поездке нужна недорогая гостиница для молодых путешественников с общими комнатами.|Pension;Reinigung
v17.22|Wie viel kostet eine Übernachtung?|Сколько стоит одна ночёвка?|Übernachtung|В учебной гостинице спрашивают стоимость размещения на одну ночь.|Versicherung;Führung
v17.26|Eine Übernachtung kostet vierzig Euro, Frühstück inklusive.|Одна ночёвка стоит сорок евро, завтрак включён.|inklusive|В учебной гостинице за завтрак не нужно доплачивать сверх названной цены.|extra;getrennt
v20.11|Das Studium beginnt im Oktober.|Учёба в вузе начинается в октябре.|Studium|В учебном разговоре человек начинает обучение в высшем учебном заведении.|Schuljahr;Stundenplan
v20.13|Der Stundenplan hängt an der Tür.|Расписание занятий висит на двери.|Stundenplan|В учебной школе на листе указаны предметы по дням и часам.|Wörterbuch;Antwortbogen
v20.14|Das Schuljahr endet im Sommer.|Учебный год заканчивается летом.|Schuljahr|В учебном разговоре называют полный год обучения в школе, не семестр.|Semester;Stundenplan
v20.15|Dieses Semester habe ich viel zu lesen.|В этом семестре мне нужно много читать.|Semester|В учебном вузе речь об одной половине учебного года.|Jahrhundert;Woche
v20.20|Die Grammatik hilft mir beim Schreiben.|Грамматика помогает мне писать.|Grammatik|В учебном языке человек изучает правила построения слов и предложений.|Aussprache;Übersetzung
v21.05|Mein Name steht auf dem Antwortbogen.|Моё имя указано на бланке ответов.|Antwortbogen|В учебном задании ответы вписывают в специальный бланк.|Reisepass;Konto
v21.06|In diesem Satz ist eine Lücke.|В этом предложении есть пропуск.|Lücke|В учебном тексте отсутствует одно слово, на его месте пустое пространство.|Note;Prüfung
v22.04|Dieser Mitarbeiter arbeitet seit Mai hier.|Этот сотрудник работает здесь с мая.|Mitarbeiter|В учебной организации говорят о человеке из её коллектива, не о клиенте.|Kunde;Gast
v22.10|Der Handwerker repariert das Fenster.|Мастер чинит окно.|Handwerker|В учебном доме специалист выполняет ручную ремонтную работу.|Journalist;Fotograf
v22.12|Der Fotograf macht ein Bild vom Haus.|Фотограф снимает дом.|Fotograf|В учебном разговоре человек профессионально создаёт снимки.|Journalist;Sekretär
v22.13|Der Sekretär organisiert die Termine.|Секретарь организует встречи.|Sekretär|В учебном офисе сотрудник ведёт записи и расписание руководителя.|Mechaniker;Architekt
v22.17|Diese Stellenanzeige ist schon alt.|Это объявление о вакансии уже старое.|Stellenanzeige|В учебной газете работодатель сообщает о свободном рабочем месте.|Bewerbung;Zeugnis
v22.21|Für diese Stelle brauchst du Berufserfahrung.|Для этой вакансии тебе нужен опыт работы.|Berufserfahrung|В учебной вакансии важно, что кандидат уже работал по профессии, а не только учился.|Grundschule;Schuljahr
x72.das-praktikum-praktika|Ich mache im Sommer ein Praktikum.|Летом я прохожу стажировку.|Praktikum|В учебном разговоре человек временно знакомится с работой на практике в рамках обучения.|Vorstellungsgespräch;Vertrag
g24.1|Der Bus kommt nicht. Deshalb gehen wir zu Fuß.|Автобус не приходит. Поэтому мы идём пешком.|gehen|В учебной сцене deshalb стоит первым во втором главном предложении. Сразу после него нужен личный глагол.|wir gehen;geht
v23.01|Der Betrieb hat zwanzig Mitarbeiter.|На предприятии двадцать сотрудников.|Betrieb|В учебном описании речь о хозяйственном предприятии, а не об одном проекте.|Projekt;Bericht
v23.18|Wie viel verdienst du pro Stunde?|Сколько ты зарабатываешь в час?|verdienst|В учебном разговоре спрашивают оплату труда, не расходы.|sparst;bezahlst
g24.2|Es regnet. Trotzdem gehen wir spazieren.|Идёт дождь. Несмотря на это, мы идём гулять.|Trotzdem|В учебной сцене прогулка состоится вопреки неудобному обстоятельству.|Deshalb;Außerdem
`);
