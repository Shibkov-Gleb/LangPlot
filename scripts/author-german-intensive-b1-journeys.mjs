import{batch}from'./german-intensive-batch.mjs';const b=batch('b1');
const rows=`
41|lena|Die Eisenbahn fährt nachts hier nicht. Und wegen der Umleitung fällt auch der zweite Bus aus.|Железная дорога здесь ночью не работает. А из-за объезда отменён и второй автобус.
41|robert|Dann hilft die Rückfahrkarte niemandem. Wir bezahlen die einfache Fahrkarte für die Hinfahrt und organisieren den Rückweg getrennt.|Тогда билет туда и обратно никому не поможет. Оплатим билет в одну сторону для поездки туда и организуем возвращение отдельно.
41|artjom|Den Ausfall schreiben wir zum Dienstplan. Sonst sieht morgen wieder alles passend aus.|Отмену внесём в план смен. Иначе завтра опять будет казаться, что всё подходит.
42|eva|Am Automaten steht ein anderer Fahrpreis als auf diesem Aushang.|В автомате указана другая стоимость проезда, чем на этом объявлении.
42|artjom|Der Aushang ist vom letzten Jahr. Für deine Strecke brauchen wir diese Zone.|Объявление прошлогоднее. Для твоего маршрута нужна эта зона.
42|eva|Dann lese ich erst die neue Karte. Ich möchte morgen nicht wieder an derselben Frage stehen.|Тогда я сначала прочитаю новую схему. Я не хочу завтра снова застрять на том же вопросе.
43|lena|Wir müssen drüben einsteigen. Die Straße überqueren wir an der Ampel.|Нам нужно сесть на другой стороне. Улицу перейдём на светофоре.
43|michail|Müssen wir die Fahrkarte entwerten? Auf meiner steht noch keine Zeit.|Нам нужно прокомпостировать билет? На моём ещё нет времени.
43|artjom|Ja, vor dem Einsteigen. Diese fünf Sekunden nehmen wir uns auch.|Да, до посадки. На эти пять секунд мы тоже найдём время.
44|driver|Ich sehe hinter der Kurve kein sicheres Ende der Spur. Die Höchstgeschwindigkeit ist hier nicht das Problem.|Я не вижу за поворотом безопасного конца полосы. Разрешённая скорость здесь не главная проблема.
44|lena|Ich notiere das Kennzeichen unseres Wagens und die Zeit. Unsere Geschwindigkeit war beim ersten Signal schon null.|Я записываю номер нашей машины и время. При первом сигнале наша скорость уже была нулевой.
45|driver|Das Motorrad hinter uns darf hupen. Davon wird die gesperrte Spur nicht frei.|Мотоцикл за нами может сигналить. От этого закрытая полоса не откроется.
45|michail|Ich dachte, wir könnten nur die stehenden Wagen überholen.|Я думал, мы могли бы просто обогнать стоящие машины.
45|driver|Eine Geldstrafe wäre noch das kleinere Problem. Ich fahre dort auch bei einer Panne nicht ohne Freigabe hinein.|Штраф был бы ещё меньшей проблемой. Я и при поломке не поеду туда без разрешения.
46|driver|Vor der Garage müssen wir abbiegen. Bitte wieder anschnallen, bevor wir fahren.|Перед гаражом нужно повернуть. Пожалуйста, снова пристегнитесь, прежде чем мы поедем.
46|artjom|Ich lege den Bericht weg. Wer hat hier Vorfahrt?|Я уберу отчёт. У кого здесь преимущество?
46|driver|Wir müssen dem anderen Kraftfahrzeug Vorfahrt gewähren. Hier zählt das Schild, nicht unsere Eile.|Мы должны уступить дорогу другому автомобилю. Здесь имеет значение знак, а не наша спешка.
47|eva|Kaufen die Einheimischen hier auch Souvenirs, oder nur die Gäste?|Местные жители здесь тоже покупают сувениры или только гости?
47|artjom|Die meisten kaufen Brot. In der Saison ist es vormittags schnell weg.|Большинство покупает хлеб. В сезон он быстро заканчивается до полудня.
47|lena|Eine Fahrt durch die Region können wir später machen. Dieser kleine Brauch, erst einmal Kaffee zu trinken, reicht heute.|Поездку по региону можно устроить позже. Этого маленького обычая — сначала выпить кофе — сегодня достаточно.
48|eva|Im Ausland brauchte ich ein Visum. Bei der Passkontrolle wollten sie wissen, ob ich zurückkomme.|За границей мне нужна была виза. На паспортном контроле хотели знать, вернусь ли я.
48|artjom|Und hier müssen wir erst klären, welche Papiere heute gelten. Nicht deine ganze Kultur auf ein Formular schreiben.|А здесь мы должны сначала выяснить, какие документы действительны сегодня. Не вписывать всю твою культуру в бланк.
48|eva|Der Zoll kontrollierte auch Waren für den Export. Meine Tasche war leichter als ihre Liste.|Таможня проверяла и товары на экспорт. Моя сумка была легче их списка.
48|lena|Diese Währung kenne ich nur aus dem Archiv. Den heutigen Wechselkurs kann ich dir nicht versprechen.|Эту валюту я знаю только по архиву. Обещать сегодняшний обменный курс я тебе не могу.
48|eva|Traditionen bleiben manchmal länger als Geld. Andere verschwinden, bevor jemand sie aufschreibt.|Традиции иногда живут дольше денег. Другие исчезают, прежде чем кто-то их запишет.
49|passerby|Der Hafen ist die andere Richtung. Wenn Sie am Ufer stehen, sind Sie zu weit gegangen.|Порт в другой стороне. Если окажетесь на берегу, значит, ушли слишком далеко.
49|artjom|Danke. Ich kann mich offenbar auch in meiner eigenen Stadt verlaufen.|Спасибо. Я, оказывается, могу заблудиться и в своём городе.
49|eva|Gut, dass der Brunnen nicht auf deinen alten Plan hören muss.|Хорошо, что фонтан не обязан слушаться твоего старого плана.
50|eva|Auf dem alten Angebot steht noch eine Rundfahrt. Wird sie abgesagt?|В старом предложении ещё есть экскурсионная поездка. Её отменят?
50|lena|Ja. Auch die Hütte am See ist noch nicht geprüft. Wir schreiben den Gästen, bevor jemand dort wartet.|Да. Домик у озера тоже ещё не проверен. Мы напишем гостям, прежде чем кто-нибудь будет ждать там.
51|hotel-clerk|Die Cafeteria schließt um acht. Danach hat meine Kollegin Dienst. Die Nummer steht am Telefon.|Кафетерий закрывается в восемь. Потом дежурит моя коллега. Номер указан у телефона.
51|eva|Ist die Klimaanlage Teil der Ausstattung? Ich höre sie nachts.|Кондиционер входит в оснащение номера? Я слышу его ночью.
51|hotel-clerk|Ja. Sie können ihn hier ausschalten. Einen Schlafsack brauchen Sie nicht; Bettwäsche ist im Schrank.|Да. Его можно выключить здесь. Спальный мешок вам не нужен; постельное бельё в шкафу.
51|eva|Danke. Dann frage ich morgen die Rezeptionistin, wenn noch etwas fehlt.|Спасибо. Тогда я завтра спрошу сотрудницу стойки регистрации, если чего-то ещё не хватит.
52|robert|Der Reiseveranstalter hat die Broschüre noch nicht geändert. Dort ist Vollpension inbegriffen.|Организатор поездок ещё не изменил брошюру. Там включён полный пансион.
52|lena|Das Hotel bietet nur Halbpension an. Das müssen wir vor dem Einchecken erklären.|Отель предлагает только полупансион. Нужно объяснить это до заселения.
52|artjom|Und beim Auschecken darf niemand die Differenz selbst bezahlen müssen. Das war unser Angebot.|И при выезде никому не придётся самому оплачивать разницу. Это было наше предложение.
53|michail|Der Umzug ist vorübergehend. Du musst daraus keinen Reiseabbruch machen.|Переезд временный. Тебе не нужно превращать его в досрочное прекращение поездки.
53|artjom|Ich weiß. Aber wenn etwas von der Firma fehlt, muss ich einen Verlust melden. Auch wenn du nicht mehr hier wohnst.|Я знаю. Но если пропадёт что-то из имущества компании, я должен сообщить об утрате. Даже если ты больше здесь не живёшь.
53|michail|Dann klär den Bestand. Meine neue Adresse ist keine Liste der Geräte.|Тогда проверь имущество. Мой новый адрес — не список устройств.
54|doctor|Beschreiben Sie Ihren Zustand mit eigenen Worten. Geht es um die Fitness oder um neue Beschwerden?|Опишите своё состояние своими словами. Речь о физической форме или о новых жалобах?
54|michail|Nicht um einen verletzten Muskel. Ich habe keine Verletzung an der Brust. Es geht vor allem um den Schlaf.|Не о повреждённой мышце. У меня нет травмы груди. Прежде всего речь о сне.
54|doctor|Dann beginnen wir damit. Halsschmerzen und die anderen Punkte auf dem Blatt können Sie verneinen, wenn sie nicht passen.|Тогда начнём с этого. На вопросы о боли в горле и других пунктах листа можно ответить отрицательно, если это не про вас.
55|michail|Ich bin erschöpft. Manchmal wird mir beim Aufstehen schwindelig, und ich fange an zu schwitzen.|Я измотан. Иногда, когда встаю, у меня кружится голова и я начинаю потеть.
55|artjom|Spürst du gerade etwas Schmerzhaftes?|Ты сейчас чувствуешь что-то болезненное?
55|michail|Nein. Hör auf meinen Atem: Ich kann ruhig atmen. Ich möchte nur gerade nicht sprechen.|Нет. Послушай моё дыхание: я могу дышать спокойно. Просто сейчас я не хочу говорить.
56|lena|Du kannst dich erholen und trotzdem den Kontakt zur Klinik halten. Eine Therapie macht deine Frage nicht unwichtig.|Ты можешь восстановиться и всё равно поддерживать связь с клиникой. Лечение не делает твой вопрос неважным.
56|michail|Ich möchte nur vermeiden, dass jedes Gespräch über Hilfe zu einem Gespräch über mich wird.|Я просто хочу избежать того, чтобы каждый разговор о помощи становился разговором обо мне.
56|artjom|Auf dem Blatt steht auch: mit dem Rauchen aufhören und genug schlafen. Das ist ein allgemeines Merkblatt, kein Urteil über deinen Plan.|На листе ещё написано: бросить курить и высыпаться. Это общая памятка, а не оценка твоего плана.
57|doctor|Die Sprechstunde der anderen Praxis beginnt morgen. Den Termin für den Zahnarzt können Sie unabhängig davon behalten.|Приём в другой практике начинается завтра. Запись к стоматологу можно оставить независимо от этого.
57|michail|Dann nehme ich den Zettel mit. Die Behandlung betrifft den Schlaf, keine Operation.|Тогда я возьму листок. Лечение касается сна, это не операция.
57|artjom|Hier ist noch ein Pflaster für deinen Finger. Den Rest der Unterlagen lässt du bei dir.|Вот ещё пластырь для твоего пальца. Остальные документы оставишь у себя.
58|doctor|Die Versichertenkarte brauche ich nur für die Krankenversicherung. Die Krankschreibung enthält keine vollständige Diagnose.|Карточка застрахованного нужна мне только для страхования. В больничном нет полного диагноза.
58|michail|Auf dem Informationsblatt stehen eine Spritze, ein Verband und ein Antibiotikum. Das betrifft nicht alles mich, oder?|В памятке указаны укол, повязка и антибиотик. Это ведь не всё относится ко мне?
58|doctor|Nein. Das sind Beispiele. Eine Infektion und ein Schmerzmittel werden nur eingetragen, wenn sie tatsächlich eine Rolle spielen.|Нет. Это примеры. Инфекцию и обезболивающее указывают только тогда, когда они действительно имеют значение.
59|doctor|Bevor wir Sie behandeln, erklären wir die nächsten Schritte. Wenn Sie Schmerzen haben, sagen Sie es bitte.|Прежде чем начать лечение, мы объясним следующие шаги. Если вам больно, пожалуйста, скажите.
59|michail|Ich möchte nachfragen, bevor ich ein Medikament einnehme. Und ich möchte die Zeit nicht selbst messen müssen.|Я хочу переспросить до того, как приму лекарство. И я не хочу сам засекать время.
59|doctor|Das übernehmen wir. Wer Sie zu Hause pflegt, bekommt nur die Information, die Sie freigeben.|Это мы возьмём на себя. Тот, кто ухаживает за вами дома, получит только информацию, которой вы разрешите поделиться.
59|michail|Ein entspannender Abend wäre mir heute lieber als noch eine Tabelle. Die Fragen nehme ich trotzdem mit.|Расслабляющий вечер мне сегодня милее ещё одной таблицы. Но вопросы я всё равно возьму с собой.
60|lena|Wir rufen die Vertretung der Leitung. Deine Vertrauensperson kann dabei sein, aber die Meldung darf nicht warten.|Мы позвоним заместителю руководителя. Твоё доверенное лицо может присутствовать, но сообщение не должно ждать.
60|artjom|Dann beginne ich mit dem, was ich selbst versäumt habe. Danach mit seiner Nachricht.|Тогда я начну с того, что упустил сам. Потом перейду к его сообщению.
`;
for(const row of rows.trim().split('\n')){const[n,s,de,ru]=row.split('|');b.append(+n,[[s,de,ru]]);}
