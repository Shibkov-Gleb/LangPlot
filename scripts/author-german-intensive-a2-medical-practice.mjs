import{read,lemma}from'./german-intensive-data.mjs';import{addPractice}from'./german-intensive-authoring.mjs';
const root='content/editorial/de-a2-v4/',words=[...read(root+'vocabulary.json'),...read(root+'supplements.json')];
const rows=`
v18.05|Das Blut ist noch auf dem Hemd.|Кровь ещё на рубашке.|Blut|В учебной сцене царапина оставила красный след на ткани. Назовите жидкость.|Hemd;Foto
v18.06|Die Haut ist hier rot.|Кожа здесь красная.|Haut|В учебном осмотре речь о внешнем покрове руки, а не о суставе или ногте.|Schulter;Hand
v18.07|Man sieht den Knochen auf dem Foto.|На фотографии видна кость.|Knochen|В учебном описании нужна твёрдая часть скелета, не кожный покров.|Daumen;Hals
v18.08|Ich kann meine Schulter nicht bewegen.|Я не могу двигать плечом.|Schulter|Учебный пациент показывает на место соединения руки с туловищем, не на кисть.|Hand;Haut
v18.09|Kannst du dein Knie bewegen?|Ты можешь двигать коленом?|Knie|В учебном осмотре проверяют сустав посередине ноги, не стопу.|Bein;Ohr
v18.10|Ist das dein Knöchel?|Это твоя лодыжка?|Knöchel|В учебном разговоре назовите сустав между голенью и стопой.|Daumen;Hals
v18.11|Tut der Zeh noch weh?|Палец ноги ещё болит?|Zeh|В учебном разговоре после тесной обуви спрашивают именно о пальце ноги.|Daumen;Hals
v18.12|Ich kann den Daumen wieder bewegen.|Я снова могу двигать большим пальцем руки.|Daumen|В учебном примере речь о большом пальце руки, не о пальце ноги или лодыжке.|Zeh;Knöchel
v18.14|Mein Magen ist leer.|У меня пустой желудок.|Magen|Назовите внутренний орган пищеварения, а не всю область живота.|Bauch;Hals
v18.15|Ist dein Hals noch trocken?|У тебя ещё пересохло горло?|Hals|В учебном разговоре речь о сухости в горле, не о коже руки.|Daumen;Knöchel
v18.19|Ist die Körpergröße richtig?|Рост указан правильно?|Körpergröße|В учебном бланке нужно проверить строку с сантиметрами, не адресом или номером для звонков.|Adresse;Telefonnummer
v19.01|Ich möchte über meine Gesundheit sprechen.|Я хочу поговорить о своём здоровье.|Gesundheit|В учебном разговоре человек выбирает тему состояния своего здоровья, не работы или жилья.|Arbeit;Wohnung
v19.05|Wann beginnt die Sprechstunde?|Когда начинается приём у врача?|Sprechstunde|В учебном расписании нужны часы приёма врача, а не осмотр или заболевание.|Untersuchung;Krankheit
x:erlaubnis|Ich brauche deine Erlaubnis.|Мне нужно твоё разрешение.|Erlaubnis|Перед пересылкой чужой фотографии нужно согласие её владельца.|Adresse;Telefonnummer
g06.1|Könntest du die Frage wiederholen?|Не могла бы ты повторить вопрос?|Könntest|Обратитесь к одному человеку на du, смягчив просьбу. Вторая часть уже содержит инфинитив.|Könnten;Könnte
v19.10|Seit gestern habe ich Bauchschmerzen.|Со вчерашнего дня у меня болит живот.|Bauchschmerzen|Только учебный пример другого пациента: он сообщает о боли в животе, не в голове или зубах.|Kopfschmerzen;Zahnschmerzen
v19.12|Der Schnupfen ist fast weg.|Насморк почти прошёл.|Schnupfen|В учебной переписке обсуждают заложенность и выделения из носа, не кашель.|Husten;Schmerz
v19.15|Hat der Arzt Grippe gesagt?|Врач сказал «грипп»?|Grippe|Только учебный пример: уточните название болезни — грипп, не просто её симптом.|Fieber;Husten
v19.19|Die Salbe liegt neben der Tablette.|Мазь лежит рядом с таблеткой.|Salbe|В учебном примере назовите само средство в тюбике, не таблетку и не бутылку.|Tablette;Flasche
v19.22|Der Schuh kann am Knöchel wehtun.|Ботинок может причинять боль у лодыжки.|wehtun|В учебном примере тесная обувь вызывает боль. Нужен глагол, называющий это ощущение.|helfen;warten
v19.24|Der Krankenwagen ist noch nicht da.|Машина скорой помощи ещё не приехала.|Krankenwagen|Только учебная сцена: ожидают медицинскую машину для перевозки пациента, не городской транспорт.|Bus;Zug
x:notieren|Kannst du meine Frage notieren?|Ты можешь записать мой вопрос?|notieren|В учебном разговоре вопрос нужно письменно сохранить для врача, не просто прочитать или произнести заново.|lesen;wiederholen
g08.2|Die Ärztin sagt, ich soll die Frage aufschreiben.|Врач говорит, что мне следует записать вопрос.|soll|В учебном примере передайте чужую просьбу, а не собственное желание или способность.|möchte;kann
`.trim().split('\n');
for(const row of rows){const[k,de,ru,a,c,w]=row.split('|'),key=k.startsWith('x:')?words.find(x=>lemma(x.title)===k.slice(2))?.key:'de.a2.'+k;if(!key)throw Error(k);addPractice('a2',key,de,ru,a,'Определите, какую часть тела, ощущение, предмет или намерение нужно назвать. Для формы глагола проверьте лицо и смысл просьбы.',{caption:c,wrong:w.split(';')});}
