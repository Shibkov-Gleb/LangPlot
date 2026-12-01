import{batch}from'./german-intensive-batch.mjs';const b=batch('b1');
const rows=`
81|eva|Das Kapitel klingt wie ein Märchen. Ein Mann kommt, und plötzlich fehlt niemandem mehr etwas.|Эта глава звучит как сказка. Приходит один человек, и вдруг никому ничего не нужно.
81|lena|Nur die nächste Seite macht daraus Kritik. Das ist keine Fantasie mehr, wenn Menschen dort selbst widersprechen.|Только следующая страница превращает это в критику. Это уже не фантазия, если люди там сами возражают.
82|mara|Im Foyer hängt eine kleine Ausstellung. Ich sehe mir lieber ein Gemälde an, als noch in der Oper zu sitzen.|В фойе небольшая выставка. Я лучше посмотрю на картину, чем продолжу сидеть в опере.
82|artjom|Ich habe vorhin einen Thriller von demselben Regisseur gesehen. Er benutzt denselben Ausdruck für Angst.|Я недавно видел триллер того же режиссёра. Он использует тот же способ выражать страх.
82|mara|Heute brauche ich keinen Vergleich. Nur das Bild und ein bisschen Platz.|Сегодня мне не нужно сравнение. Только картина и немного места.
83|lena|Der Untertitel ist an dieser Stelle unvollständig. Die Aufnahme handelt nicht nur von einer historischen Entscheidung.|В этом месте субтитр неполный. Запись рассказывает не только об историческом решении.
83|artjom|Sie ist nicht unterhaltsam. Aber sie ist bewegend, gerade weil ich diesen Satz wiedererkenne.|Она не развлекает. Но она трогает, именно потому что я узнаю эту фразу.
83|eva|Dann brauchst du Unterstützung beim Ändern. Kein schöneres Bild von dir selbst.|Тогда тебе нужна поддержка в том, чтобы измениться. Не более красивое изображение себя самого.
84|player|Das ist keine Meisterschaft. Unsere Gegner warten schon, und du streitest mit dem Schiedsrichter über unseren Wechsel.|Это не чемпионат. Соперники уже ждут, а ты споришь с судьёй о нашей замене.
84|michail|Der Spielstand ist knapp. Ein Fan ruft schon nach einer Verlängerung.|Счёт почти равный. Один болельщик уже требует дополнительное время.
84|artjom|Dann beenden wir erst diesen Streit. Der nächste Punkt gehört auch zu derselben Regel.|Тогда сначала закончим этот спор. На следующее очко распространяется то же правило.
85|organizer|Für den Rekord gibt es den Preis. Für seine Hilfe danken wir danach. Die Leistung steht im Ergebnisblatt.|За рекорд дают приз. За помощь мы поблагодарим потом. Результат есть в протоколе.
85|eva|Dann darf er unser Vorbild sein, ohne dass wir ihm ein fremdes Ergebnis schenken.|Тогда он может быть для нас примером без того, чтобы мы дарили ему чужой результат.
85|player|Das Sportgerät gehört übrigens dem Verein. Wir räumen es nach der Feier gemeinsam weg.|Кстати, спортивный инвентарь принадлежит клубу. После праздника уберём его вместе.
86|lena|Vorhin konntest du dich aufwärmen, springen und ein Tor schießen, ohne allein über alle zu entscheiden.|Только что ты мог размяться, прыгать и забить гол, не принимая решения за всех один.
86|michail|Und wir haben unentschieden gespielt. Ich wollte den Gegner besiegen.|И мы сыграли вничью. Я хотел победить соперника.
86|artjom|Dann kannst du deine Leistung bewerten. Aber ein verlorenes Spiel gibt niemandem weniger Rechte.|Тогда ты можешь оценить свою игру. Но проигрыш никого не лишает прав.
87|eva|Im Gebirge änderte sich zuerst die Höhe des Weges. Nicht viel. Genug, dass Menschen stolperten.|В горах сначала изменилась высота дороги. Ненамного. Достаточно, чтобы люди спотыкались.
87|lena|Dann schreiben wir auch kleine Unterschiede auf. Nicht erst eine Straße, die ganz fehlt.|Тогда будем записывать и небольшие различия. Не только улицу, исчезнувшую целиком.
88|lena|Die Wettervorhersage meldet keinen Frost. Trotzdem sind diese steilen Stufen nass.|Прогноз не обещает заморозков. Но эти крутые ступени всё равно мокрые.
88|eva|Vorhin war mir in der Hitze noch zu warm. Jetzt stehen wir im Schatten und es könnte sogar hageln.|Только что мне было слишком жарко на солнце. Теперь мы в тени, и даже может пойти град.
88|artjom|Dann drehen wir um. Ein alter Bericht hält weder den Regen noch unseren Fuß fest.|Тогда поворачиваем. Старый отчёт не удержит ни дождь, ни нашу ногу.
89|lena|Der Himmel wird heller, aber die Jacken sind noch nicht trocken.|Небо светлеет, но куртки ещё не высохли.
89|eva|Ich fange an zu frieren. Wenn morgen Eis auf dem Weg liegt, gehen wir dort nicht ohne neue Prüfung hin.|Я начинаю мёрзнуть. Если завтра на дороге будет лёд, мы не пойдём туда без новой проверки.
90|mara|Das künstliche Netz braucht Energie wie ein kleines Kraftwerk. Es ist kein unsichtbares Band ohne Kosten.|Искусственная сеть требует энергии, как небольшая электростанция. Это не невидимая связь без затрат.
90|lena|Dann zählen wir den Verbrauch und die Menschen. Nicht nur die erfolgreichen Übergänge.|Тогда посчитаем расход и людей. Не только удачные переходы.
91|robert|Für die Industrie wäre diese Technik interessant. Auch der Import von Material würde schneller.|Для промышленности эта технология была бы интересна. И ввоз материалов стал бы быстрее.
91|lena|Schneller bedeutet nicht automatisch mehr Umweltschutz. Abfall und Umweltverschmutzung stehen auch in unserer Rechnung.|Быстрее не означает автоматически больше защиты природы. Отходы и загрязнение тоже есть в наших расчётах.
91|eva|Und das Recycling der alten Geräte? Die verschwinden nicht, wenn ihr eine neue Seite druckt.|А переработка старых устройств? Они не исчезнут, если вы напечатаете новую страницу.
92|male-neighbour|Der Staub liegt bei uns am Fenster. Und die Abgase kommen nicht nur von Ihren Messgeräten.|Пыль лежит у нас на окне. И выхлопные газы идут не только от ваших приборов.
92|lena|Das stimmt. Wir müssen auch den Wasserverbrauch und die Energie zum Heizen messen.|Это правда. Нам нужно измерить и расход воды, и энергию на отопление.
92|artjom|Wir nennen etwas nicht umweltfreundlich, bevor wir seine schädlichen Folgen geprüft haben.|Мы не будем называть что-то экологичным, пока не проверим его вредные последствия.
92|eva|Diese Behälter sind wiederverwendbar. Aber das allein schützt weder Ihre Fenster noch uns vor dem Klimawandel.|Эти контейнеры можно использовать повторно. Но само по себе это не защитит ни ваши окна, ни нас от изменения климата.
92|lena|Dann schreiben wir getrennt auf, was wir verschmutzen und was wir jetzt ändern können.|Тогда отдельно запишем, что мы загрязняем и что можем изменить сейчас.
93|michail|Wenn wir mehr Energie konsumieren, können wir mehr Wege öffnen.|Если мы будем потреблять больше энергии, сможем открыть больше путей.
93|lena|Wir müssen zuerst die widersprüchlichen Folgen reduzieren. Mehr Geräte sind kein Ersatz für diese Prüfung.|Сначала нужно уменьшить число противоречащих друг другу последствий. Больше устройств не заменят эту проверку.
94|mara|Die Katze ist kein Wildtier. Für diese Art brauchen wir andere Bedingungen als für ein Schaf.|Кошка — не дикое животное. Для этого вида нужны другие условия, чем для овцы.
94|eva|Wir fragen jemanden, der sich mit Tieren auskennt. Nicht einfach den Zoo, weil sein Name auf der Karte steht.|Мы спросим того, кто разбирается в животных. Не просто зоопарк, потому что он указан на карте.
94|artjom|Am Flohmarkt gibt es vielleicht einen Korb. Gegen die Mücken brauchen wir trotzdem noch einen ruhigen Platz drinnen.|На блошином рынке, возможно, есть корзина. Но от комаров всё равно нужно найти спокойное место внутри.
95|eva|Der Bauer hat auch ein Schwein und eine Ente im Stall. Diese Feder kommt also nicht aus einem anderen Jahrhundert.|У фермера в хлеву ещё свинья и утка. Значит, это перо не из другого столетия.
95|lena|Am Draht hängt Fell. Und die Wurzel hat den unteren Pfosten angehoben.|На проволоке висит шерсть. А корень приподнял нижний столбик.
95|artjom|Der Schwanz der Ziege ist heil. Dann fotografiere ich den Zaun, nicht das Tier.|Хвост козы цел. Тогда я сфотографирую забор, а не животное.
96|mara|Die Erde ist noch feucht. Ich muss die Pflanze heute nicht gießen.|Земля ещё влажная. Сегодня растение поливать не нужно.
96|lena|Du kannst dich trotzdem darum kümmern. Wenn es blüht, bekommen wir eine neue Beobachtung, keine Garantie für Menschen.|Ты всё равно можешь о нём заботиться. Если оно зацветёт, у нас будет новое наблюдение, а не гарантия для людей.
97|lena|Die Festplatte bleibt hier. Auf dem Monitor seht ihr nur die bestätigten Daten für diese Fahrt.|Жёсткий диск остаётся здесь. На мониторе только подтверждённые данные для этой поездки.
97|artjom|Und die Taste an der Fernbedienung? Kann sie den Rückweg verändern?|А кнопка на пульте? Она может изменить обратный путь?
97|lena|Nein. Sie schaltet nur die Anzeige um. Diese Steckdose versorgt den Bildschirm, nicht die Anlage.|Нет. Она переключает только отображение. Эта розетка питает экран, а не установку.
98|lena|Das Update verändert die Software am Empfänger. Den elektrischen Anschluss ändern wir dabei nicht.|Обновление меняет программу приёмника. Электрическое подключение мы при этом не меняем.
98|mara|Dann lade ich nur das Handgerät auf. Das Kabel darf ich hier einstecken?|Тогда я заряжу только переносной прибор. Кабель можно включить здесь?
98|lena|Ja. Im Speicher dieses Programms bleibt jeder Stopp sichtbar. Es sucht keinen neuen Weg ohne Rückfrage.|Да. В памяти этой программы каждая остановка остаётся видимой. Она не ищет нового пути без уточнения.
99|mara|Vor der Übergabe müssen wir das Gerät ausschalten. Das Signal kommt danach nur vom vereinbarten Empfänger.|Перед передачей нужно выключить устройство. После этого сигнал будет идти только от согласованного приёмника.
99|lena|Bei einer Störung stoppen wir. Wir senden keine zusätzlichen Namen, nur weil eine Anzeige fehlt.|При неисправности мы останавливаемся. Мы не отправляем дополнительные имена только потому, что пропало отображение.
`;
for(const row of rows.trim().split('\n')){const[n,s,de,ru]=row.split('|');b.append(+n,[[s,de,ru]]);}
