import{read}from'./german-intensive-data.mjs';import{batch}from'./german-intensive-batch.mjs';import{sheet}from'./german-intensive-drill-sheet.mjs';const b=batch('b1');
sheet('b1',`
g03.2|Du hattest den Brief schon gelesen, bevor ich ankam.|Ты уже прочёл письмо до того, как я пришёл.|hattest|hast;wirst|Выберите Plusquamperfekt для действия, завершённого раньше другого прошлого события.
g04.1|Ich werde Ihnen morgen die Kopie bringen.|Я принесу вам копию завтра.|werde|wurde;würde|Речь об обещанном будущем действии, не о прошлом или воображаемом условии.
g05.2|Ich würde Ihnen gern die Tür öffnen.|Я с удовольствием открыл бы вам дверь.|würde|wurde;werde|Вежливое предложение помощи с Konjunktiv II.
g06.2|Ich hätte gern noch einen Tee.|Я хотел бы ещё чаю.|hätte|hatte;habe|Вежливое желание сейчас: выберите Konjunktiv II глагола haben.
`);
const p=read('content/editorial/de-b1-v4/practice-overrides.json'),rows=`
v01.18|Nicht jedes Kind kann in derselben Stadt aufwachsen.|Не каждый ребёнок может вырасти в одном и том же городе.|aufwachsen
x2.stimmen|Ob beide Angaben stimmen, prüfen wir getrennt.|Верны ли оба сведения, мы проверим отдельно.|stimmen
v01.20|Mit ihrer eigenen Werkstatt möchte sie selbstständig werden.|Со своей мастерской она хочет стать самостоятельным предпринимателем.|selbstständig werden
x6.klingen|Wie kann dieselbe Stimme auf zwei Aufnahmen so verschieden klingen?|Как один голос на двух записях может звучать так по-разному?|klingen
g03.2|Du hattest die Nummer schon notiert, als die Meldung kam.|Ты уже записал номер, когда пришло сообщение.|hattest
g04.1|Ich werde den Termin heute noch bestätigen.|Я ещё сегодня подтвержу встречу.|werde
x12.uebrig|Nach dem Essen bleibt eine Portion übrig.|После еды остаётся одна порция.|übrig
x14.gelingen|Beim zweiten Versuch könnte die Verbindung gelingen.|При второй попытке соединение могло бы получиться.|gelingen
x14.genuegen|Für diese Nachricht sollten zwei Sätze genügen.|Для этого сообщения должно хватить двух предложений.|genügen
x13.wirken|Das neue Licht lässt die Wände heller wirken.|С новым светом стены кажутся светлее.|wirken
x13.anschaffen|Wir müssen keine zweite Kamera anschaffen.|Нам не нужно приобретать вторую камеру.|anschaffen
x16.greifen|Kannst du nach dem Handtuch greifen, ohne das Gerät zu berühren?|Можешь дотянуться до полотенца, не касаясь прибора?|greifen
g05.2|Ich würde Ihnen gern beim Tragen helfen.|Я с удовольствием помог бы вам нести вещи.|würde
g06.1|Wenn wir beide Quellen hätten, würden wir jetzt vergleichen.|Если бы у нас были оба источника, мы бы сейчас сравнили.|würden
v12.08|Auch dieses Gemüse enthält Vitamine.|Эти овощи тоже содержат витамины.|Vitamine
x17.reichen|Für die zweite Gruppe muss das Wasser auch reichen.|Воды должно хватить и второй группе.|reichen
g06.2|Ich hätte gern einen ruhigen Platz.|Я хотел бы спокойное место.|hätte
v12.19|Diese Soße ist fettarm und enthält nur sehr wenig Fett.|Этот соус нежирный и содержит очень мало жира.|fettarm
x21.vorhin|Vorhin stand die Tasse noch hier.|Недавно чашка ещё стояла здесь.|Vorhin
g07.1|Der Raum wird vor dem Treffen gereinigt.|Комнату убирают перед встречей.|wird|werden;wurde
v13.22|Lass den Topf nicht allein, sonst kann das Essen anbrennen.|Не оставляй кастрюлю без присмотра, иначе еда может пригореть.|anbrennen
x22.brennen|Die Kerze darf hier nicht ohne Aufsicht brennen.|Свеча не должна здесь гореть без присмотра.|brennen
x22.seltsam|Warum ist diese Zahl so seltsam, obwohl alle anderen passen?|Почему это число такое странное, хотя все остальные подходят?|seltsam
x22.stecken|Der Brief könnte noch zwischen den beiden Büchern stecken.|Письмо, возможно, ещё лежит между двумя книгами.|stecken
v14.13|Ein vegetarisches Gericht kann mit Käse überbacken sein.|Вегетарианское блюдо может быть запечено с сыром.|vegetarisches Gericht
v14.24|Die Freunde bezahlen diesmal getrennt, jeder mit seiner Karte.|В этот раз друзья платят раздельно, каждый своей картой.|getrennt
v09.17|Für das Treffen ist sie lässig gekleidet, nicht besonders festlich.|Для встречи она одета непринуждённо, не особенно нарядно.|lässig
x28.der-beamte-n|Der Beamte rief den nächsten Namen auf.|Служащий назвал следующее имя.|Beamte
x28.schmal|Der kleine Schrank ist schmal genug für diese Ecke.|Маленький шкаф достаточно узкий для этого угла.|schmal
x27.elegant|Für die Feier kaufte er einen eleganten Anzug.|Для праздника он купил элегантный костюм.|eleganten
v09.22|Diese beiden Muster passen nicht zusammen.|Эти два узора не сочетаются.|zusammen
g10.2|Ein alter Brief liegt noch in der Tasche.|Старое письмо ещё лежит в сумке.|alter|alten;altes
v11.06|Für die zweite Karte fällt keine Gebühr an.|За вторую карту плата не взимается.|Gebühr
x35.schweigen|Die Zeugin darf auch schweigen, wenn sie erst Beratung möchte.|Свидетельница может и промолчать, если сначала хочет консультацию.|schweigen
x36.reich|Auch wer reich ist, darf nicht allein über den Ausgang entscheiden.|Даже богатый человек не вправе один решать о выходе.|reich
g12.2|Mit den Verletzten gehen wir langsam zum Ausgang.|С пострадавшими мы медленно идём к выходу.|Verletzten
v16.01|Zu den öffentlichen Verkehrsmitteln zählt auch die Straßenbahn.|К общественному транспорту относится и трамвай.|öffentlichen Verkehrsmitteln
x44.niedrig|Der kleine Tisch ist niedrig genug für das Kind.|Маленький стол достаточно низкий для ребёнка.|niedrig
x45.mitten|Mitten im Satz brach die Verbindung ab.|Посреди предложения связь прервалась.|Mitten
v18.08|Ein kleines Souvenir erinnert mich an die erste Fahrt.|Маленький сувенир напоминает мне о первой поездке.|Souvenir
v18.11|Nicht jede Tradition wird von allen Familien gleich gelebt.|Не каждая традиция одинаково соблюдается всеми семьями.|Tradition
v19.14|Die Stornierung wurde schriftlich bestätigt.|Отмену письменно подтвердили.|Stornierung
v19.15|Ohne Anzahlung bleibt das Zimmer bis morgen reserviert.|Без предоплаты номер остаётся забронированным до завтра.|Anzahlung
v19.16|Für das Frühstück ist ein kleiner Aufpreis nötig.|За завтрак нужна небольшая доплата.|Aufpreis
v20.04|Ein Symptom allein erklärt noch nicht die ganze Krankheit.|Один симптом ещё не объясняет всю болезнь.|Symptom
v20.17|Ist auch diese Bewegung schmerzhaft?|Это движение тоже болезненное?|schmerzhaft
x55.beleidigen|Eine Rückfrage soll niemanden beleidigen.|Уточняющий вопрос не должен никого оскорблять.|beleidigen
x59.entspannend|Ein kurzer Spaziergang kann entspannend sein.|Короткая прогулка может расслаблять.|entspannend
v22.13|Ihre Fähigkeit zum ruhigen Erklären hilft dem neuen Team.|Её способность спокойно объяснять помогает новой команде.|Fähigkeit
v23.08|Die Rückmeldung der zweiten Gruppe fehlt noch.|Отзыва второй группы пока нет.|Rückmeldung
v24.24|Ich unterschreibe den Vertrag erst nach der Beratung.|Я подпишу договор только после консультации.|unterschreibe
x70.einfuegen|Wir können die neue Quelle am Ende einfügen.|Можно добавить новый источник в конце.|einfügen
x70.das-mittel|Ein Mittel zum Zweck darf nicht selbst über die Menschen entscheiden.|Средство для достижения цели не должно само решать за людей.|Mittel
v25.22|Wer kann die Übergabe leiten, wenn sie abwesend ist?|Кто может руководить передачей, если её нет?|leiten
x73.zusagen|Diesen Termin kann ich noch nicht sicher zusagen.|Эту встречу я пока не могу уверенно подтвердить.|zusagen
x80.populaer|Die Ausstellung ist populär und hat viele Besucher.|Выставка популярна, у неё много посетителей.|populär
x80.ueberreden|Lass dich nicht zu einer sofortigen Unterschrift überreden.|Не позволяй уговорить себя немедленно подписать.|überreden
v28.16|Die Regisseurin erklärt der Schauspielerin die nächste Szene.|Режиссёр объясняет актрисе следующую сцену.|Regisseurin
x81.ewig|Diese Aufnahme läuft nicht ewig; nach einer Minute endet sie.|Эта запись идёт не вечно: через минуту заканчивается.|ewig
x81.der-held-en|Nicht jeder Held auf dem Plakat handelt immer richtig.|Не каждый герой на плакате всегда поступает правильно.|Held
x83.historisch|Die historische Karte zeigt eine Straße, die es hier nicht mehr gibt.|Историческая карта показывает улицу, которой здесь больше нет.|historische
x88.steil|Auch die zweite Treppe ist steil und braucht einen sicheren Handlauf.|Вторая лестница тоже крутая, ей нужны безопасные перила.|steil
x90.kuenstlich|Die Pflanze ist künstlich und braucht kein Wasser.|Растение искусственное, ему не нужна вода.|künstlich
v31.16|Ein umweltfreundliches Produkt braucht trotzdem eine Prüfung seiner Folgen.|Экологичному продукту всё равно нужна проверка последствий.|umweltfreundliches
v31.17|Zu viel Lärm kann schädlich sein.|Слишком сильный шум может быть вредным.|schädlich
v32.07|Die Mücke am Fenster ist kleiner als die Fliege.|Комар у окна меньше мухи.|Mücke
x93.verbrauchen|Wie viel Energie darf der zweite Test verbrauchen?|Сколько энергии может израсходовать второе испытание?|verbrauchen
v32.21|Auch im neuen Topf kann die Pflanze weiter wachsen.|И в новом горшке растение может продолжать расти.|wachsen
x96.bluehen|Der Baum wird erst im nächsten Frühling wieder blühen.|Дерево снова зацветёт только следующей весной.|blühen
x97.begrenzt|Der Speicher ist begrenzt und nimmt nicht jede Datei auf.|Память ограничена и вмещает не каждый файл.|begrenzt
x101.virtuell|Das Treffen findet virtuell statt; niemand muss dafür reisen.|Встреча проходит виртуально: ради неё никому не нужно ехать.|virtuell
v34.18|Nach dem Schreiben werde ich mich vom Konto abmelden.|После написания я выйду из аккаунта.|abmelden
x103.der-nutzer|Auch der Nutzer ohne Foto hat ein Recht auf geschützte Daten.|И у пользователя без фотографии есть право на защиту данных.|Nutzer
x104.stammen|Von wem stammen diese drei Angaben?|От кого происходят эти три сведения?|stammen
x109.tot|Die Frau ist nicht tot; sie hat am Morgen selbst angerufen.|Женщина не умерла: она сама звонила утром.|tot
v36.22|Wir wollen die Erlaubnis beantragen, bevor jemand das Gerät benutzt.|Мы хотим запросить разрешение до того, как кто-то воспользуется прибором.|Erlaubnis beantragen
v02.09|Ist es vernünftig, mit ungeprüften Daten schon zu starten?|Разумно ли уже запускать с непроверенными данными?|vernünftig
v02.10|Auch ein empfindlicher Mensch darf offen widersprechen.|И чувствительный человек вправе открыто возразить.|empfindlicher|salziger;ausverkaufter
x111.verurteilen|Die private Gruppe darf die Zeugin nicht selbst verurteilen.|Частная группа не вправе сама выносить приговор свидетельнице.|verurteilen
v02.04|Das neue Gerät ist zuverlässig und hält die bestätigten Werte ein.|Новый прибор надёжен и выдерживает подтверждённые значения.|zuverlässig
x111.tolerant|Tolerant zu bleiben ist bei einer fremden Meinung nicht immer leicht.|Сохранять терпимость при чужом мнении не всегда легко.|Tolerant
v02.23|Zu ihren Stärken gehört, eigene Fehler zugeben zu können.|К её сильным сторонам относится способность признавать собственные ошибки.|Stärken
x114.der-dialekt|Diesen Dialekt höre ich hier zum ersten Mal.|Этот диалект я здесь слышу впервые.|Dialekt
v05.18|Man darf nicht einfach behaupten, dass niemand mehr drinnen ist.|Нельзя просто утверждать, что внутри больше никого нет.|behaupten
v05.20|Er kann die Unterschrift nicht bestreiten; sie ist eindeutig seine.|Он не может отрицать подпись: она однозначно его.|bestreiten
x116.schlagen|Die Helfer dürfen die verschlossene Tür nicht einfach mit dem Hammer schlagen.|Помощники не могут просто бить по закрытой двери молотком.|schlagen
v37.11|Heutzutage kann man diese Daten auch ohne Papier weitergeben.|В наши дни эти данные можно передавать и без бумаги.|Heutzutage
v37.13|Nach langem Warten kam schließlich die Bestätigung.|После долгого ожидания наконец пришло подтверждение.|schließlich
x122.das-zeug-zeug|Was für Zeug liegt noch in dieser alten Tasche?|Что за вещи лежат ещё в этой старой сумке?|Zeug|Abitur;Diplom
v38.22|Die Sicherung kann einen versehentlichen Start verhindern.|Защита может предотвратить случайный запуск.|verhindern
v39.07|Bitte die Tasse nicht fallen lassen, auch wenn du erschrickst.|Пожалуйста, не урони чашку, даже если испугаешься.|fallen lassen
x127.unterwegs|Unterwegs zur Prüfung kauften sie noch Wasser.|По дороге на проверку они купили ещё воды.|Unterwegs
x126.eingreifen|Niemand soll heimlich in die Messung eingreifen.|Никто не должен тайно вмешиваться в измерение.|eingreifen
v39.14|Um den kleinen Zettel aufzuheben, musste sie sich bücken.|Чтобы поднять маленький листок, ей пришлось наклониться.|bücken
x132.ausreichen|Kann ein einziges Blatt für diesen ganzen Bericht ausreichen?|Может ли одного листа хватить на весь этот отчёт?|ausreichen
x133.der-bereich-e|Der vordere Bereich bleibt bis zur Bestätigung geschlossen.|Передняя часть остаётся закрытой до подтверждения.|Bereich
x133.die-rufnummer|Diese Rufnummer gehört zum bestätigten Kontakt, nicht zu einer alten Aufnahme.|Этот номер принадлежит подтверждённому контакту, не старой записи.|Rufnummer
v41.19|Die zweite Gruppe warnt vor einer unklaren Markierung.|Вторая группа предупреждает о неясной отметке.|vor
x142.zerstoeren|Wasser könnte diese ungeschützte Datei auf dem Papier zerstören.|Вода могла бы уничтожить эту незащищённую бумажную запись.|zerstören
x152.klemmen|Auch ein kleines Schloss kann klemmen.|Даже маленький замок может заедать.|klemmen
g13.1|Der wartende Fahrer liest den Aushang.|Ожидающий водитель читает объявление.|wartende
g13.2|Die geprüfte Karte bleibt bei der Gruppe.|Проверенная карта остаётся у группы.|geprüfte
x158.zurechtkommen|Ohne klare Nummer wird die nächste Gruppe nur schwer zurechtkommen.|Без ясного номера следующей группе будет трудно справиться.|zurechtkommen
x159.schwach|Der Beleg ist schwach; wir brauchen eine zweite Quelle.|Доказательство слабое: нужен второй источник.|schwach
x162.glaubwuerdig|Ist der Bericht auch ohne den Namen der Zeugin glaubwürdig?|Достоверен ли отчёт и без имени свидетельницы?|glaubwürdig
x167.dauerhaft|Die zweite Kopie bleibt dauerhaft im geschützten Archiv.|Вторая копия навсегда остаётся в защищённом архиве.|dauerhaft
`;
for(const row of rows.trim().split('\n')){const[k,de,ru,answer,w]=row.split('|'),wrong=w?.split(';')??p['de.b1.'+k]?.wrong;if(!wrong)throw Error('Missing review choices '+k);b.reviews([k,de,ru,answer,'Новая реконструкция записи журнала. Выберите выражение по смыслу и форме.',wrong.join(';')].join('|'));}
