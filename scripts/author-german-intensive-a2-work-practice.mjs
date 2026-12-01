import{batch}from'./german-intensive-batch.mjs';const b=batch('a2');
b.drills(`
v17.07|Mit welcher Fluggesellschaft fliegst du?|Какой авиакомпанией ты летишь?|Fluggesellschaft|В учебной поездке спрашивают название компании, выполняющей авиарейс.|Jugendherberge;Pension
v17.08|Bitte zeigen Sie Ihre Bordkarte.|Пожалуйста, покажите посадочный талон.|Bordkarte|В учебном аэропорту перед посадкой просят документ с местом и номером рейса.|Bankkarte;Kreditkarte
g19.2|Wenn ich früher zu spät kam, wartete Lena auf mich.|Когда я раньше опаздывал, Лена меня ждала.|Wenn|В учебной истории речь о повторявшемся в прошлом событии, а не об одном случае.|Als;Ob
g20.1|Weißt du, wann die Führung beginnt?|Ты знаешь, когда начинается экскурсия?|beginnt|В учебном косвенном вопросе после вопросительного слова нужен глагол в конце.|beginnen;beginne
v17.11|Der Rucksack ist zu schwer.|Рюкзак слишком тяжёлый.|Rucksack|В учебном походе вещи несут в сумке на спине с двумя лямками.|Reisepass;Helm
v17.12|Mein Reisepass ist noch gültig.|Мой загранпаспорт ещё действителен.|Reisepass|В учебной поездке проверяют документ для пересечения границы.|Fahrplan;Einkaufszettel
v17.15|Der Schlüssel liegt am Empfang.|Ключ лежит на стойке приёма.|Empfang|В учебной гостинице гость забирает ключ у стойки, где встречают посетителей.|Bahnsteig;Grill
v17.18|Auf dem Campingplatz gibt es noch freie Plätze.|В кемпинге ещё есть свободные места.|Campingplatz|В учебной поездке ищут оборудованную территорию для палаток.|Spielplatz;Parkplatz
v17.19|Wir schlafen heute in einem Zelt.|Сегодня мы спим в палатке.|Zelt|В учебном походе временное укрытие сделано из ткани на стойках.|Schloss;Kaufhaus
v17.27|Wir müssen noch an der Rezeption einchecken.|Нам ещё нужно зарегистрироваться на стойке.|einchecken|В учебной гостинице прибывшие гости оформляют заселение.|stornieren;grillen
v20.01|Welches Fach magst du am liebsten?|Какой учебный предмет тебе нравится больше всего?|Fach|В учебном школьном разговоре выбирают между математикой, историей и физикой.|Gehalt;Konto
v20.02|In Biologie lernen wir etwas über Pflanzen.|На биологии мы узнаём о растениях.|Biologie|В учебном расписании нужен предмет о живых организмах.|Physik;Geografie
v20.03|Heute haben wir einen Versuch in Chemie.|Сегодня у нас опыт по химии.|Chemie|В учебном расписании предмет изучает вещества и их превращения.|Geschichte;Literatur
v20.04|In Physik sprechen wir über Energie.|На физике мы говорим об энергии.|Physik|В учебном расписании предмет изучает силы, движение и энергию.|Literatur;Geschichte
v20.05|In Geografie arbeiten wir mit einer Landkarte.|На географии мы работаем с картой.|Geografie|В учебном расписании предмет изучает страны, местность и Землю.|Chemie;Literatur
v20.06|In Geschichte lesen wir über das alte Rathaus.|На истории мы читаем о старой ратуше.|Geschichte|В учебном расписании предмет посвящён событиям прошлого.|Physik;Biologie
v20.07|Ich interessiere mich für russische Literatur.|Я интересуюсь русской литературой.|Literatur|В учебном разговоре обсуждают романы, рассказы и стихи.|Geografie;Chemie
v20.08|Meine Schwester geht noch in die Grundschule.|Моя сестра ещё ходит в начальную школу.|Grundschule|В учебном разговоре ребёнок учится на первой ступени школьного образования.|Hochschule;Berufsschule
v20.09|An zwei Tagen ist er in der Berufsschule, sonst im Betrieb.|Два дня он в профессиональной школе, в остальные — на предприятии.|Berufsschule|В учебном описании профессиональное обучение сочетает занятия и работу.|Grundschule;Touristeninformation
v20.16|Ich bin noch Anfänger und brauche ein einfaches Buch.|Я ещё начинающий, и мне нужна простая книга.|Anfänger|В учебной библиотеке человек только начал изучать предмет.|Arbeitgeber;Mechaniker
v20.19|Dieses Wort finde ich im Wörterbuch.|Это слово я найду в словаре.|Wörterbuch|В учебной библиотеке ищут книгу со значениями слов, а не последовательными уроками.|Lehrbuch;Stundenplan
v20.21|Lesen hilft meinem Wortschatz.|Чтение помогает моему словарному запасу.|Wortschatz|В учебном разговоре человек хочет знать больше слов, а не исправить отдельные звуки.|Gehalt;Antwortbogen
v20.22|Kannst du meine Aussprache verbessern?|Можешь улучшить моё произношение?|Aussprache|В учебной сцене человек неправильно произносит звуки, хотя пишет слово верно.|Übersetzung;Grammatik
v20.23|Die Übersetzung ist noch nicht fertig.|Перевод ещё не готов.|Übersetzung|В учебной работе текст передают на другом языке.|Ausbildung;Arbeitszeit
v20.24|Kannst du diesen Brief übersetzen?|Можешь перевести это письмо?|übersetzen|В учебной работе немецкое письмо нужно передать по-русски.|unterstreichen;abgeben
v20.26|Ich möchte das Gedicht auswendig lernen.|Я хочу выучить стихотворение наизусть.|auswendig|В учебной подготовке нужно воспроизвести текст без книги.|geradeaus;kostenlos
v20.27|Ich mache mir Notizen zum Gespräch.|Я делаю записи о разговоре.|Notizen|В учебном разговоре человек кратко записывает важные мысли для памяти.|Schulden;Überstunden
v20.28|Beim Lesen mache ich Fortschritte.|В чтении я делаю успехи.|Fortschritte|В учебном разговоре навык заметно улучшается.|Überstunden;Notizen
v21.04|Ich lese zuerst die Anweisung.|Сначала я прочитаю инструкцию.|Anweisung|В учебном задании нужно понять, что и в каком порядке делать.|Quittung;Bordkarte
v21.10|Welche Note hast du in Deutsch?|Какая у тебя оценка по немецкому?|Note|В учебной школе спрашивают результат по принятой шкале оценивания.|Schicht;Stelle
v21.11|Für diese Antwort gibt es einen Punkt.|За этот ответ дают один балл.|Punkt|В учебном задании начисляют одну единицу результата, а не итоговую оценку по предмету.|Lohn;Bericht
v21.13|Ich hoffe, die Prüfung zu bestehen.|Я надеюсь сдать экзамен.|bestehen|В учебной подготовке желают получить успешный результат экзамена.|durchfallen;stornieren
v21.14|Ich möchte nicht wieder durchfallen.|Я не хочу снова провалиться на экзамене.|durchfallen|В учебном разговоре человек боится не сдать экзамен.|bestehen;umsteigen
v21.23|Bitte unterstreiche das wichtigste Wort.|Пожалуйста, подчеркни самое важное слово.|unterstreiche|В учебном задании нужно провести линию под словом, а не просто выделить его цветом.|markiere;ergänze
v21.24|Bitte markiere alle Namen mit Farbe.|Пожалуйста, выдели все имена цветом.|markiere|В учебном задании имена нужно выделить цветом, без линии под ними.|unterstreiche;ergänze
v22.08|Die Architektin plant ein neues Haus.|Архитектор проектирует новый дом.|Architektin|В учебном описании женщина занимается проектированием зданий.|Mechanikerin;Fotografin
v22.09|Der Mechaniker repariert den Motor.|Механик чинит двигатель.|Mechaniker|В учебной мастерской специалист устраняет поломки машин.|Journalist;Sekretär
x69.der-vertrag-vertraege|Ich lese den Vertrag vor der Unterschrift.|Я читаю договор перед подписанием.|Vertrag|В учебном разговоре стороны письменно согласуют права и обязанности.|Stundenplan;Rezept
v22.14|Nach der Ausbildung möchte ich dort arbeiten.|После профессионального обучения я хочу там работать.|Ausbildung|В учебном разговоре человек заканчивает подготовку к профессии.|Abfahrt;Portion
v22.15|Der Auszubildende lernt noch in der Werkstatt.|Ученик ещё обучается в мастерской.|Auszubildende|В учебной мастерской человек осваивает профессию по программе подготовки.|Arbeitgeber;Gast
v22.18|Ich schicke meine Bewerbung heute ab.|Сегодня я отправлю заявку на работу.|Bewerbung|В учебном поиске работы отправляют резюме и сопроводительное письмо.|Arbeitszeit;Münze
x70.gefallen|Gefällt dir diese Stelle?|Тебе нравится эта вакансия?|Gefällt|В учебном разговоре спрашивают, нравится ли предложение собеседнику.|Fehlt;Schmeckt
g23.2|Die Werkstatt ist geschlossen. Deshalb komme ich morgen.|Мастерская закрыта. Поэтому я приду завтра.|komme|В учебной фразе deshalb занимает первое место главного предложения; глагол сразу после него.|ich komme;kommen
v22.19|Ich bewerbe mich um eine Stelle als Mechaniker.|Я подаю заявку на вакансию механика.|um|В учебной заявке названо место, которое человек хочет получить. Восстановите управление глагола.|mit;nach
v22.20|Mein Vorstellungsgespräch ist am Dienstag.|Моё собеседование во вторник.|Vorstellungsgespräch|В учебном поиске работы кандидат лично разговаривает с будущим работодателем.|Praktikum;Einkaufszettel
v22.22|Seit Januar bin ich arbeitslos.|С января я безработный.|arbeitslos|В учебном разговоре человек сейчас не имеет работы, но ищет её.|kostenlos;gefährlich
v22.23|Die Stelle ist in Vollzeit.|Вакансия с полной занятостью.|Vollzeit|В учебном объявлении требуется полная стандартная рабочая неделя.|Teilzeit;Freizeit
v22.24|Ich möchte eine Stelle in Teilzeit.|Я хочу работу с неполной занятостью.|Teilzeit|В учебном объявлении рабочих часов меньше полной нормы.|Vollzeit;Freizeit
v22.25|Ich suche eine neue Stelle.|Я ищу новую работу.|Stelle|В учебном разговоре после увольнения ищут рабочее место.|Anweisung;Scheibe
v22.26|Ich interessiere mich für diese Stelle.|Меня интересует эта вакансия.|für|В учебном разговоре человек проявляет интерес к работе. Дополните управление возвратного глагола.|um;nach
v22.27|Sie arbeitet in Teilzeit, nur zwanzig Stunden pro Woche.|Она работает неполный день, всего двадцать часов в неделю.|in Teilzeit|В учебном описании сотрудница работает примерно половину стандартной нормы.|in Vollzeit;am Wochenende
v23.03|Dieses Unternehmen hat hundert Mitarbeiter.|В этой компании сто сотрудников.|Unternehmen|В учебном описании речь о коммерческой организации в целом, не об одном её проекте.|Projekt;Bericht
v23.06|Unser neues Projekt beginnt im Mai.|Наш новый проект начинается в мае.|Projekt|В учебной компании запускают ограниченную по цели и сроку работу.|Gehalt;Konto
v23.07|Der Bericht über die Reparatur ist fertig.|Отчёт о ремонте готов.|Bericht|В учебной мастерской письменно описали ход и результат работы.|Anzug;Lohn
v23.12|Kannst du diese Unterlage kopieren?|Можешь скопировать этот документ?|kopieren|В учебном офисе нужно сделать ещё один экземпляр документа.|stornieren;servieren
v23.13|Meine Arbeitszeit beginnt um acht.|Моё рабочее время начинается в восемь.|Arbeitszeit|В учебном расписании указан оплачиваемый период работы.|Freizeit;Öffnungszeit
v23.14|Morgen habe ich die frühe Schicht.|Завтра у меня ранняя смена.|Schicht|В учебной мастерской сотрудники работают посменно; человек начинает раньше других.|Überweisung;Portion
v23.15|Jede Überstunde wird bezahlt.|Каждый сверхурочный час оплачивается.|Überstunde|В учебном договоре отдельно учитывают час сверх обычного рабочего времени.|Schicht;Münze
v23.16|Mein Gehalt kommt jeden Monat.|Моя зарплата поступает каждый месяц.|Gehalt|В учебном договоре установлена одинаковая ежемесячная сумма.|Rabatt;Pfand
v23.17|Der Lohn beträgt fünfzehn Euro pro Stunde.|Оплата труда составляет пятнадцать евро в час.|Lohn|В учебном объявлении оплату рассчитывают по отработанным часам.|Rabatt;Trinkgeld
v23.19|Auf meinem Konto ist noch Geld.|На моём счёте ещё есть деньги.|Konto|В учебном банке проверяют остаток на личном счёте.|Zelt;Rezept
v23.21|Die Überweisung dauert einen Tag.|Банковский перевод занимает один день.|Überweisung|В учебном банке деньги отправили с одного счёта на другой.|Kopie;Quittung
v23.25|Wann kannst du mir das Geld zurückzahlen?|Когда ты сможешь вернуть мне деньги?|zurückzahlen|В учебном разговоре нужно вернуть взятую в долг сумму.|ausgeben;verdienen
v23.26|Heute möchte ich keine Überstunden machen.|Сегодня я не хочу работать сверхурочно.|Überstunden|В учебном разговоре человек отказывается работать дольше обычного графика.|Fortschritte;Notizen
v23.27|Morgen habe ich einen Tag frei.|Завтра у меня выходной день.|frei|В учебном расписании завтра нет рабочих обязанностей.|krank;offen
`);
