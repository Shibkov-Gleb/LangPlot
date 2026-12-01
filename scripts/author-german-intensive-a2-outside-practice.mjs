import{batch}from'./german-intensive-batch.mjs';const b=batch('a2');
b.phone(99,'artjom','Артём предлагает следующую спокойную партию.',['Spielen wir morgen noch einmal?','Сыграем завтра ещё раз?'],'Обсудить желание продолжить игру. Не предполагать победителя или выбор режима с подсказками; согласовать занятие и закончить разговор.',[['Ja. Aber erst nach dem Essen.','Да. Но только после еды.','Gut. Ich stelle das Brett bis dahin weg.','Хорошо. До этого уберу доску.'],['Morgen lieber nicht.','Завтра лучше нет.','In Ordnung. Die Figuren laufen uns nicht weg.','Хорошо. Фигуры от нас не убегут.']]);
b.drills(`
v33.03|Gibt es noch eine andere Möglichkeit?|Есть ещё другая возможность?|Möglichkeit|В учебном обсуждении ищут ещё один допустимый способ действия.|Entfernung;Länge
v33.04|Die Wahl liegt bei dir.|Выбор за тобой.|Wahl|В учебном разговоре право выбрать один из вариантов принадлежит собеседнику.|Summe;Menge
v33.05|Diese Entscheidung betrifft uns alle.|Это решение касается нас всех.|Entscheidung|В учебном обсуждении уже выбран один вариант действий, затрагивающий всю группу.|Übersetzung;Ankunft
v33.06|Das ist eine neue Chance für uns.|Это новый шанс для нас.|Chance|В учебном разговоре появилась благоприятная возможность добиться желаемого.|Gefahr;Lüge
v33.07|Der erste Versuch war ein Erfolg.|Первая попытка была успешной.|Erfolg|В учебном проекте попытка дала желаемый результат.|Unfall;Fehler
v33.08|Ein wichtiges Detail fehlt auf dem Foto.|На фотографии не хватает важной детали.|Detail|В учебной проверке отсутствует небольшая, но существенная подробность.|Jahrhundert;Gehalt
v33.14|Ohne Schlüssel ist das unmöglich.|Без ключа это невозможно.|unmöglich|В учебной комнате дверь нельзя открыть предложенным способом вовсе.|notwendig;nützlich
v33.15|Diese Liste ist für die Vorbereitung nützlich.|Этот список полезен для подготовки.|nützlich|В учебной работе список помогает достичь цели, но не является обязательным.|notwendig;unmöglich
v33.18|Wir schreiben den Bericht gemeinsam.|Мы вместе пишем отчёт.|gemeinsam|В учебном проекте все участвуют в одной работе сообща.|allein;heimlich
v33.19|Wir können zum Beispiel mit dem Bus fahren.|Например, мы можем поехать на автобусе.|zum Beispiel|В учебном разговоре называют один пример из нескольких возможностей.|im Voraus;vor Kurzem
v33.20|Wir müssen heute eine Entscheidung treffen.|Сегодня нам нужно принять решение.|treffen|В учебном обсуждении нужно завершить выбор. Дополните устойчивое сочетание с существительным.|füllen;heben
v34.01|Die Lage des Hotels ist sehr praktisch.|Расположение гостиницы очень удобное.|Lage|В учебной поездке оценивают, где находится гостиница относительно нужных мест.|Richtung;Länge
v34.02|In welche Richtung müssen wir gehen?|В каком направлении нам нужно идти?|Richtung|В учебном маршруте спрашивают, куда направить движение.|Menge;Lage
v34.12|Bitte gehen Sie hinein. Das Büro ist offen.|Пожалуйста, заходите внутрь. Офис открыт.|hinein|В учебном здании человека приглашают снаружи в помещение.|hinaus;entlang
v34.13|Wir gehen durch diese Tür hinaus.|Через эту дверь мы выходим наружу.|hinaus|В учебном здании человек покидает помещение и выходит на улицу.|hinein;herum
v34.14|Das Café liegt gegenüber dem Rathaus.|Кафе находится напротив ратуши.|gegenüber|В учебном плане кафе и ратуша стоят по разные стороны одной улицы лицом друг к другу.|entlang;durch
v34.15|Wir gehen den Fluss entlang.|Мы идём вдоль реки.|entlang|В учебном маршруте путь повторяет линию берега, не пересекает реку.|hinein;hinaus
v34.17|Wir gehen um das Haus herum.|Мы обходим дом вокруг.|herum|В учебном маршруте огибают здание по внешней стороне, не заходят в него.|hinein;hinaus
g30.2|Von allen Wegen ist dieser am kürzesten.|Из всех путей этот самый короткий.|am kürzesten|В учебном сравнении трёх маршрутов нужен превосходный результат после ist.|kürzer;kurz
g31.1|In einer Stunde beginnt das Konzert.|Через час начинается концерт.|In|В учебном расписании событие наступит спустя час от текущего момента.|Seit;Vor
v34.20|Gibt es in der Nähe eine Apotheke?|Поблизости есть аптека?|in der Nähe|В учебном городе ищут место на небольшом расстоянии от себя.|im Voraus;in Teilzeit
v34.22|Der Tisch ist rund, nicht eckig.|Стол круглый, а не угловатый.|rund|В учебной комнате форма столешницы — круг.|tief;flach
v34.23|Der See ist hier sehr tief.|Озеро здесь очень глубокое.|tief|В учебном описании от поверхности воды до дна большое расстояние.|flach;weich
v34.24|Das Wasser ist hier flach.|Здесь мелкая вода.|flach|В учебном описании дно близко к поверхности, глубина небольшая.|tief;hart
v34.26|Die Schule ist am Ende der Straße.|Школа находится в конце улицы.|am Ende der Straße|В учебном плане нужный дом последний на улице.|im Voraus;im Erdgeschoss
v34.27|An der Ampel gehen wir nach links.|У светофора пойдём налево.|nach links|В учебном маршруте поворот в левую сторону, не прямо и не вправо.|nach rechts;geradeaus
v37.03|Bitte drücken Sie auf den Knopf.|Пожалуйста, нажмите на кнопку.|drücken|В учебном устройстве кнопку нужно вдавить пальцем.|ziehen;werfen
v37.04|Du musst an der Tür ziehen, nicht drücken.|Тебе нужно потянуть дверь, а не толкать.|ziehen|В учебном здании дверь открывается к себе.|drücken;füllen
v37.05|Bitte wirf den Ball zu mir.|Пожалуйста, брось мне мяч.|wirf|В учебной игре мяч нужно отправить другому человеку по воздуху рукой.|heb;zieh
v37.06|Pass auf, sonst fällt das Glas.|Осторожно, иначе стакан упадёт.|fällt|В учебной кухне стакан вот-вот сорвётся с края вниз.|hängt;steht
v37.08|Ich räume die leeren Tassen weg.|Я убираю пустые чашки.|weg|В учебной комнате чашки нужно убрать со стола. Дополните отделяемую часть глагола.|an;ein
v37.09|Du kannst dich hier hinlegen.|Здесь ты можешь прилечь.|hinlegen|В учебной комнате человек устал и хочет принять лежачее положение.|hinstellen;einpacken
v37.10|Wo soll ich den Stuhl hinstellen?|Куда мне поставить стул?|hinstellen|В учебной комнате стул нужно поставить в выбранное место, не положить на бок.|hinlegen;wegwerfen
v37.11|Die Jacke hängt hinter der Tür.|Куртка висит за дверью.|hängt|В учебной комнате одежду подвесили на крючок.|fällt;liegt
v37.16|Bitte schließ die Tür ab.|Пожалуйста, запри дверь на ключ.|ab|В учебной комнате дверь нужно не просто прикрыть, а запереть. Дополните отделяемую приставку.|auf;an
v37.17|Kannst du mir die Tür aufschließen?|Можешь отпереть мне дверь?|aufschließen|В учебной комнате дверь заперта, у собеседника есть ключ.|abschließen;einpacken
v37.19|Bitte fülle die Flasche mit Wasser.|Пожалуйста, наполни бутылку водой.|fülle|В учебной кухне в пустую бутылку нужно налить воду.|hebe;werfe
v37.23|Diesen alten Zettel kannst du wegwerfen.|Этот старый листок можешь выбросить.|wegwerfen|В учебной комнате ненужный листок отправляют в мусор.|mitbringen;aufheben
v37.26|Bitte leg das Buch zurück.|Пожалуйста, положи книгу обратно.|zurück|В учебной библиотеке вещь возвращают на прежнее место. Дополните отделяемую часть глагола.|an;auf
v37.27|Ich habe meinen Schal im Bus liegen lassen.|Я оставил шарф в автобусе.|liegen lassen|В учебной поездке вещь забыли на сиденье и уехали без неё.|kennen lernen;spazieren gehen
v24.10|Dieses Rätsel ist schwer zu lösen.|Эту загадку трудно разгадать.|Rätsel|В учебном вечере друзья ищут ответ на логическую загадку.|Spielplatz;Verein
v24.11|Im Kreuzworträtsel fehlt noch ein Wort.|В кроссворде не хватает ещё одного слова.|Kreuzworträtsel|В учебной газете слова вписывают в пересекающиеся клетки.|Brettspiel;Kartenspiel
v24.13|Darf ich dich fotografieren?|Можно тебя сфотографировать?|fotografieren|В учебной прогулке просят разрешение сделать снимок человека.|stricken;angeln
v24.16|Wir basteln ein kleines Haus aus Papier.|Мы мастерим маленький домик из бумаги.|basteln|В учебном занятии руками делают поделку из бумаги и клея.|stricken;malen
v24.17|Meine Tante strickt einen Schal.|Моя тётя вяжет шарф.|strickt|В учебном описании из пряжи спицами делают шарф.|näht;malt
v24.19|Die Gartenarbeit macht mir Spaß.|Работа в саду приносит мне удовольствие.|Gartenarbeit|В учебном разговоре человек любит поливать, сажать и ухаживать за грядками.|Ausbildung;Fotografie
v24.20|Im Sommer möchten wir am See zelten.|Летом мы хотим пожить в палатке у озера.|zelten|В учебной поездке ночуют в переносном тканевом укрытии.|angeln;stricken
v24.21|Mein Vater geht am Sonntag angeln.|В воскресенье мой отец пойдёт удить рыбу.|angeln|В учебном отдыхе человек берёт удочку, чтобы ловить рыбу.|basteln;zelten
v24.22|Wir wandern morgen auf den Hügel.|Завтра мы пойдём в пеший поход на холм.|wandern|В учебной поездке планируют длительный пеший маршрут на природе.|angeln;stricken
v24.24|Die Reise war ein großes Abenteuer.|Поездка была большим приключением.|Abenteuer|В учебной истории необычная поездка полна неожиданных событий.|Lehrbuch;Kostüm
v24.26|Wir verbringen viel Zeit mit Musik.|Мы проводим много времени за музыкой.|verbringen|В учебном разговоре нужно выразить, на какое занятие уходит время.|stricken;angeln
v24.27|Heute möchte ich etwas Neues ausprobieren.|Сегодня я хочу попробовать что-нибудь новое.|ausprobieren|В учебном отдыхе выбирают занятие, которым раньше не занимались.|aufbewahren;abschließen
v25.05|Die Musikerin spielt heute Geige.|Сегодня музыкант играет на скрипке.|Musikerin|В учебном концерте женщина профессионально играет музыку.|Schauspielerin;Journalistin
v25.06|Welches Instrument spielst du?|На каком инструменте ты играешь?|Instrument|В учебном разговоре спрашивают, играет ли человек на скрипке, фортепиано или барабанах.|Album;Kartenspiel
v25.08|Die Geige liegt in ihrem Kasten.|Скрипка лежит в своём футляре.|Geige|В учебном концерте ищут небольшой струнный инструмент, на котором играют смычком.|Schlagzeug;Bühne
v25.09|Das Schlagzeug steht hinter der Band.|Ударная установка стоит позади группы.|Schlagzeug|В учебном концерте барабаны и тарелки занимают отдельное место.|Geige;Publikum
v25.11|Ich höre gern klassische Musik.|Я люблю слушать классическую музыку.|klassische Musik|В учебном разговоре человек предпочитает симфонии и сонаты.|ein Kartenspiel;einen Zeitplan
v25.12|Das neue Album enthält zwölf Lieder.|Новый альбом содержит двенадцать песен.|Album|В учебном разговоре обсуждают музыкальный выпуск из нескольких записей.|Instrument;Schlagzeug
v25.13|Heute möchte ich eine Komödie sehen.|Сегодня я хочу посмотреть комедию.|Komödie|В учебном киновечере выбирают смешной игровой фильм.|Dokumentarfilm;Zeitplan
v25.14|Dieser Zeichentrickfilm ist auch für Erwachsene.|Этот мультфильм и для взрослых тоже.|Zeichentrickfilm|В учебном киновечере выбирают анимационный фильм с нарисованными персонажами.|Dokumentarfilm;Bericht
v25.15|Der Dokumentarfilm zeigt das Leben in der Stadt.|Документальный фильм показывает жизнь в городе.|Dokumentarfilm|В учебном кино показывают реальные события и людей без игрового сюжета.|Zeichentrickfilm;Komödie
v25.16|Die Serie hat zehn Folgen.|В сериале десять серий.|Serie|В учебном разговоре обсуждают историю, выходящую несколькими эпизодами.|Bühne;Geige
v25.18|Sie spielt die Hauptrolle im Film.|Она играет главную роль в фильме.|Hauptrolle|В учебном кино актриса играет центрального персонажа.|Nachspeise;Bühne
v25.19|Der Schauspieler spricht sehr leise.|Актёр говорит очень тихо.|Schauspieler|В учебном театре человек исполняет роль персонажа на сцене.|Musiker;Zuschauer
v25.23|Die Zeitschrift erscheint jeden Monat.|Журнал выходит каждый месяц.|Zeitschrift|В учебной библиотеке ищут периодическое издание со статьями, не отдельную книгу.|Roman;Gedicht
v25.25|Im Kino kommt vor dem Film Werbung.|В кино перед фильмом идёт реклама.|Werbung|В учебном кино перед сеансом показывают ролики о товарах.|Aussprache;Berufserfahrung
v25.26|Mein Bruder spielt ein Instrument.|Мой брат играет на инструменте.|spielt|В учебном описании брат умеет исполнять музыку. Дополните сочетание с инструментом.|macht;trifft
v25.27|Wir gehen heute ins Konzert.|Сегодня мы идём на концерт.|ins|В учебном плане действие направлено на посещение концерта. Дополните предлог с артиклем.|im;am
v26.04|Ein Spieler fehlt noch.|Ещё не хватает одного игрока.|Spieler|В учебной команде для начала матча нужен ещё один участник игры.|Trainer;Zuschauer
v26.07|Das Rennen beginnt um zehn.|Гонка начинается в десять.|Rennen|В учебном соревновании участники состязаются в скорости до финиша.|Training;Turnier
v26.10|Der Ball ist im Tor.|Мяч в воротах.|Tor|В учебном футбольном матче мяч попал в сетку между стойками.|Stadion;Schläger
v26.20|Ich brauche einen neuen Schläger für Tennis.|Мне нужна новая ракетка для тенниса.|Schläger|В учебной тренировке нужен предмет с ручкой, которым отбивают мяч.|Ski;Helm
v26.21|Meine Ski sind noch im Keller.|Мои лыжи ещё в подвале.|Ski|В учебной зимней поездке ищут две длинные доски для скольжения по снегу.|Schläger;Turnschuhe
v26.22|Im Winter möchte ich Schlittschuh laufen.|Зимой я хочу кататься на коньках.|Schlittschuh laufen|В учебном зимнем отдыхе планируют кататься по льду на металлических лезвиях.|Rad fahren;Schach spielen
v26.23|Auf diesen Berg kann ich nicht klettern.|На эту гору я не могу взобраться.|klettern|В учебном походе для подъёма нужны и руки, и ноги, не только ходьба.|joggen;stricken
v26.25|Ich möchte öfter Rad fahren.|Я хочу чаще кататься на велосипеде.|Rad fahren|В учебном отдыхе человек выбирает двухколёсный транспорт с педалями.|Schlittschuh laufen;Schach spielen
v26.26|Ich nehme morgen an einem Wettbewerb teil.|Завтра я участвую в соревновании.|teil|В учебном объявлении человек будет участником соревнования. Дополните отделяемую часть глагола.|auf;mit
v26.27|Vor dem Training wärmen wir uns auf.|Перед тренировкой мы разминаемся.|auf|В учебной спортивной сцене мышцы сначала разогревают упражнениями. Дополните отделяемую часть глагола.|ab;ein
v26.28|Ich möchte wieder Sport treiben.|Я хочу снова заниматься спортом.|treiben|В учебном разговоре нужно дополнить устойчивое сочетание с общим названием физической активности.|treffen;füllen
x108.der-spass-sg|Das Spiel macht mir Spaß.|Игра приносит мне удовольствие.|Spaß|В учебном вечере человеку приятно играть, он получает удовольствие.|Angst;Sorgen
`);
