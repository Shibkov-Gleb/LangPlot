import{batch}from'./german-intensive-batch.mjs';const b=batch('b1');
const rows=`
21|eva|Den Teig hat sie mit der Hand geprüft. Eine Creme nach einem genauen Rezept gab es nur an Geburtstagen.|Тесто она проверяла рукой. Крем по точному рецепту бывал только на днях рождения.
21|lena|Und dieses Kraut? Der Geschmack kommt mir bekannt vor.|А эта трава? Вкус кажется мне знакомым.
21|eva|Das wuchs hinter dem Haus. Nach der Ernte hing es in der Küche. Ich weiß nicht mehr, wie es hieß.|Она росла за домом. После сбора висела на кухне. Я уже не помню, как она называлась.
22|lena|Ich werde umrühren. Kannst du das Gemüse klein schneiden?|Я помешаю. Можешь мелко нарезать овощи?
22|eva|Ja. Das Brot möchte ich in Scheiben schneiden. So kann jeder selbst nehmen.|Да. Хлеб я хочу нарезать ломтиками. Так каждый сможет взять сам.
22|artjom|Hier ist noch Schmutz auf dem Brett. Ich wasche es zuerst.|На доске ещё грязь. Я сначала её вымою.
22|eva|Der dunkle Fleck bleibt auch nach dem Waschen. Das ist keine neue Spur aus der Zukunft.|Тёмное пятно остаётся и после мытья. Это не новый след из будущего.
23|eva|Es ist eine Gewohnheit: Erst prüfen, ob ich etwas behalten darf. Selbst bei einer Schüssel Suppe.|Это привычка: сначала проверять, можно ли мне что-то оставить себе. Даже тарелку супа.
23|artjom|Bei mir ist die Ausrede meistens Arbeit. Ich prüfe noch eine Zahl und vergesse zu essen.|У меня отговорка чаще всего — работа. Я проверяю ещё одно число и забываю поесть.
24|lena|Ich bringe eine Kanne Wasser. Das Buffet draußen ist später für alle offen, auch ohne Gespräch mit uns.|Я принесу кувшин воды. Буфет снаружи позже будет открыт для всех, и без разговора с нами.
24|eva|Ist die Suppe eure Spezialität? Sie steht seit drei Tagen auf jedem Plan.|Суп — ваше фирменное блюдо? Он уже три дня в каждом плане.
24|artjom|Bisher eher unsere einzige sichere Entscheidung in dieser Küche.|Пока скорее наше единственное надёжное решение на этой кухне.
25|waiter|Das vegetarische Gericht enthält Milch. Als Getränk möchten Sie Wasser ohne Kohlensäure?|Вегетарианское блюдо содержит молоко. Из напитков вы хотите воду без газа?
25|eva|Ja, bitte. Und den Betrag für mein Essen möchte ich auf der Rechnung sehen.|Да, пожалуйста. И сумму за мою еду я хочу увидеть в счёте.
25|waiter|Natürlich. Der Service ist schon im Preis enthalten. Sie müssen nichts zusätzlich bestellen.|Конечно. Обслуживание уже включено в цену. Ничего дополнительно заказывать не нужно.
26|robert|Sie berechnen die Mehrwertsteuer schon im Preis. Das ist der vollständige Betrag.|Они уже включают НДС в цену. Это полная сумма.
26|eva|Dann muss ich nicht auf eine zweite Rechnung warten. Wird das Brot extra berechnet?|Тогда мне не нужно ждать второго счёта. За хлеб платят отдельно?
26|waiter|Nein. Es gehört zum Essen. Ich schreibe es Ihnen gern auf.|Нет. Он входит в стоимость еды. Я с удовольствием это запишу.
27|seller|Seide sieht elegant aus, ist aber empfindlich. Für jeden Tag empfehle ich dieses Material.|Шёлк выглядит элегантно, но он деликатный. На каждый день я рекомендую этот материал.
27|eva|Der Stil gefällt mir. Nur dieser Knopf lässt sich schwer schließen.|Фасон мне нравится. Только эту пуговицу трудно застегнуть.
27|seller|Dann probieren Sie erst die andere Größe. Ein schöner Mantel muss auch passen.|Тогда сначала примерьте другой размер. Красивое пальто должно ещё и подходить.
28|eva|Die blaue Jacke sitzt locker. Ist sie an den Schultern zu breit?|Синяя куртка сидит свободно. Она не слишком широкая в плечах?
28|lena|Nein, das ist ein lässiger Schnitt. Du kannst die Arme gut bewegen.|Нет, это свободный повседневный крой. Ты можешь свободно двигать руками.
29|lena|Mir fällt auf, dass wir seit dem Essen nur noch über Kleidung sprechen. Hier ist es nicht mehr gemütlich.|Я замечаю, что мы после еды говорим только об одежде. Здесь уже неуютно.
29|michail|Mein Hemd muss nicht mit einem guten Menschen zusammenpassen. Es muss zu meiner Hose passen.|Моя рубашка не обязана подходить к образу хорошего человека. Она должна подходить к моим брюкам.
29|artjom|Ich habe dich zu einem Bild gemacht. Ich möchte wieder hören, was du selbst sagst.|Я превратил тебя в изображение. Я хочу снова слышать то, что говоришь ты сам.
30|robert|Der Katalog mit der alten Aussage ist schon gedruckt. Die Ware liegt beim Eingang.|Каталог со старым утверждением уже напечатан. Товар лежит у входа.
30|lena|Dann nehmen wir ihn dort weg. Die Korrektur darf nicht nur in einer Datei stehen, die niemand öffnet.|Тогда уберём его оттуда. Исправление не должно оставаться только в файле, который никто не открывает.
31|robert|Unsere Marke steht jetzt für ein Versprechen, das wir zurücknehmen. Niemand wird das ein Schnäppchen nennen.|Теперь наша марка означает обещание, которое мы забираем обратно. Выгодной покупкой это никто не назовёт.
31|artjom|Wir brauchen keinen Schlussverkauf. Wir brauchen eine klare Rückerstattung für bereits bezahlte Reisen.|Нам не нужна распродажа. Нам нужен понятный возврат денег за уже оплаченные поездки.
31|lena|Ein Umtausch gegen einen Gutschein reicht nicht, wenn jemand sein Geld zurückhaben möchte.|Обмена на купон недостаточно, если человек хочет вернуть деньги.
31|robert|Die nächste Zahlung ist morgen fällig. Ohne Einnahmen wird es eng.|Следующий платёж должен быть внесён завтра. Без доходов будет трудно.
31|artjom|Dann prüfen wir das heute. Eine Garantie für Sicherheit können wir nicht verkaufen, solange wir sie nicht geben können.|Тогда проверим это сегодня. Мы не можем продавать гарантию безопасности, пока не можем её дать.
32|lena|Die Bestellung ist bestätigt, aber diese Größe ist ausverkauft. Eine andere ist sofort erhältlich.|Заказ подтверждён, но этот размер распродан. Другой есть в наличии сразу.
32|robert|Kann der Kundenservice uns entgegenkommen und die Lieferung teilen?|Может ли служба поддержки пойти нам навстречу и разделить доставку?
32|eva|Unsere Forderung bleibt einfach: ein sicheres Bett für jede Person. Kein Rabatt auf das Risiko.|Наше требование остаётся простым: безопасная кровать для каждого. Никакой скидки на риск.
33|eva|Ein Armband ist ein Artikel, den man zurückgeben kann. Meine Daten sind es nicht.|Браслет — это товар, который можно вернуть. Мои данные — нет.
33|robert|Die Geräte werden jährlich geprüft. Die Kosten habe ich bisher pauschal berechnet.|Устройства проверяют ежегодно. Расходы я до сих пор рассчитывал общей суммой.
33|artjom|Dann rechne auch die Arbeit ohne Armband mit. Wir müssen uns ein gutes Verfahren leisten können.|Тогда учти и работу без браслета. У нас должна быть возможность позволить себе нормальную процедуру.
34|eva|Ich möchte den Kontostand sehen, nicht deine private Geldbörse. Hat der Fonds ein eigenes Bankkonto?|Я хочу увидеть остаток на счёте, а не твой личный кошелёк. У фонда есть отдельный банковский счёт?
34|robert|Ja. Vom Einkommen der Firma geht ein Teil dorthin. Dazu kommen Gebühren für die Verwaltung.|Да. Туда идёт часть дохода компании. Ещё есть плата за управление.
34|lena|Und dieser Zuschlag? Wir dürfen sparsam sein, aber wir müssen wissen, wofür wir zahlen.|А эта надбавка? Мы можем экономить, но должны знать, за что платим.
35|robert|Das Budget enthält meine Ersparnisse und einen Kredit. Die Zinsen fallen auch ohne Fahrgäste an.|В бюджет входят мои сбережения и кредит. Проценты начисляются и без пассажиров.
35|lena|Hier steht eine Mahnung. Welche Zahlung ist offen?|Здесь напоминание об оплате. Какой платёж не внесён?
35|robert|Die Steuer für das letzte Quartal. Die Bankleitzahl auf der alten Vorlage ist falsch.|Налог за последний квартал. Банковский код в старом шаблоне неверен.
35|artjom|Dann korrigieren wir die Vorlage. Jetzt Geld abzuheben löst den Fehler in der Überweisung nicht.|Тогда исправим шаблон. Если сейчас снять деньги, ошибка в переводе от этого не исчезнет.
36|eva|Wenn wir uns Geld leihen, muss der andere wissen, wofür. Das gilt auch, wenn wir selbst etwas verleihen.|Если мы берём деньги взаймы, другой должен знать, на что. Это верно и когда мы сами даём взаймы.
36|michail|Ich wollte nicht mit deiner Geldbörse verschwinden. Ich wollte Geld auf das Konto einzahlen.|Я не собирался исчезать с твоим кошельком. Я хотел внести деньги на счёт.
36|artjom|Das weiß ich. Ich frage nach der Herkunft, nicht danach, ob du das Geld abgibst.|Я знаю. Я спрашиваю о происхождении денег, а не о том, отдашь ли ты их.
37|lena|Der Weg zur Stadtbibliothek führt durch die Fußgängerzone. Den Tunnel lassen wir heute aus.|Дорога в городскую библиотеку идёт через пешеходную зону. В тоннель сегодня не пойдём.
37|artjom|Hier ist eine Einfahrt. Auch in dieser Einbahnstraße können Wagen auf den Gehweg fahren.|Здесь въезд. Даже на этой улице с односторонним движением машины могут пересекать тротуар.
37|eva|Dann schreiben wir erst am nächsten sicheren Platz. Ich möchte nicht wegen einer Zahl hier stehen bleiben.|Тогда запишем уже в следующем безопасном месте. Я не хочу оставаться здесь из-за одного числа.
38|clerk|Die Öffnungszeiten stehen am Eingang des Freizeitzentrums. Unsere Durchsage ersetzt das Schild nicht.|Часы работы указаны у входа в досуговый центр. Наше объявление по громкой связи не заменяет табличку.
38|eva|Und die Tür dort ist die Ausfahrt?|А та дверь — это выезд?
38|clerk|Für Lieferwagen, ja. Der Ausgang für Besucher ist auf dieser Seite.|Для грузовых фургонов — да. Выход для посетителей с этой стороны.
39|lena|Der Raum ist günstig gelegen, direkt am Eingang. Der Fluchtweg muss trotzdem frei bleiben.|Комната удобно расположена, прямо у входа. Но путь эвакуации должен оставаться свободным.
39|eva|Kann ich die Regeln sachlich prüfen, ohne dass mein Name öffentlich wird?|Я могу спокойно проверить правила, не делая своё имя публичным?
39|artjom|Ja. Deine Fragen werden nicht automatisch zu einer Nachricht für alle.|Да. Твои вопросы не превращаются автоматически в сообщение для всех.
40|eva|Diesen Bericht bekomme ich nur oben? Die Distanz ist kurz, aber die Treppe ist ein Problem.|Этот отчёт можно получить только наверху? Расстояние небольшое, но лестница — проблема.
40|lena|Wir bringen ihn herunter. Die nächste Beratung muss barrierefrei zugänglich sein.|Мы принесём его вниз. На следующую консультацию должен быть доступ без физических препятствий.
40|artjom|Und der ganze Vertrag kommt mit. Nicht nur die Seite, die uns gefällt.|И весь договор принесём тоже. А не только страницу, которая нам нравится.
`;
for(const row of rows.trim().split('\n')){const[n,s,de,ru]=row.split('|');b.append(+n,[[s,de,ru]]);}
