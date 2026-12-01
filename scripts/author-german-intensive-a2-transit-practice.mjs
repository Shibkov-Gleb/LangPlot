import{batch}from'./german-intensive-batch.mjs';const b=batch('a2');
b.append(57,[['michail','Kann ich das Licht probieren, bevor wir fahren?','Могу я проверить свет, прежде чем мы поедем?'],['jan','Ja. Ich stehe vor dem Auto und sehe nach.','Да. Я встану перед машиной и посмотрю.']]);
b.drills(`
g16.2|Die Kopie des Plans bleibt hier.|Копия плана остаётся здесь.|des Plans|В учебном описании нужно сказать, какого документа это копия. Мужской род, Genitiv.|den Plan;dem Plan
x50.verschieden|Die beiden Adressen sind verschieden.|Два адреса различаются.|verschieden|В учебном журнале указаны разные, не совпадающие адреса.|gleich;einverstanden
x49.vorbei|Wir gehen am Rathaus vorbei.|Мы проходим мимо ратуши.|vorbei|В учебном маршруте здание остаётся сбоку, внутрь не заходят.|hin;zurück
x50.das-ziel-e|Unser Ziel ist der Bahnhof.|Наша цель — вокзал.|Ziel|В учебном маршруте называют конечный пункт движения.|Anfang;Reifen
g17.1|Wir warten, weil der Bus noch nicht da ist.|Мы ждём, потому что автобуса ещё нет.|weil|В учебной сцене ожидание объясняют причиной. В придаточном глагол в конце.|dass;aber
v15.19|Wo müssen wir aussteigen?|Где нам нужно выйти из транспорта?|aussteigen|В учебной поездке пассажиры уже в автобусе и хотят покинуть его на нужной остановке.|einsteigen;umsteigen
g18.1|Wenn der Bus kommt, steigen wir ein.|Когда придёт автобус, мы сядем.|Wenn|В учебной сцене речь об ожидаемом будущем событии, после которого начнётся действие.|Als;Weil
x54.boese|Bist du mir böse?|Ты на меня сердишься?|böse|В учебном разговоре после ошибки спрашивают, сердится ли собеседник.|modern;roh
x55.meistens|Meistens fahre ich mit dem Bus, nur am Sonntag zu Fuß.|Чаще всего я езжу на автобусе, только по воскресеньям хожу пешком.|Meistens|В учебном описании привычка действует в большинство дней, но не всегда.|Nie;Immer
x54.modern|Dieser Fahrkartenautomat ist sehr modern.|Этот билетный автомат очень современный.|modern|В учебной поездке новый автомат оснащён самыми недавними технологиями.|alt;roh
x56.der-kiosk-e|Am Kiosk kaufe ich eine Zeitung.|В киоске я куплю газету.|Kiosk|В учебном городе газету покупают в небольшом торговом павильоне.|Rathaus;Kreisverkehr
g19.1|Als ich gestern ankam, war der Laden schon zu.|Когда я вчера приехал, магазин уже был закрыт.|Als|В учебной истории назван один конкретный приезд в прошлом.|Wenn;Ob
x57.probieren|Ich möchte die neue Lampe erst probieren.|Я хочу сначала опробовать новую лампу.|probieren|В учебной мастерской проверяют вещь в действии перед использованием.|sparen;bügeln
`);
