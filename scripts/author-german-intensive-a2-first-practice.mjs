import{read,lemma}from'./german-intensive-data.mjs';import{addPractice}from'./german-intensive-authoring.mjs';
const root='content/editorial/de-a2-v4/',words=[...read(root+'vocabulary.json'),...read(root+'supplements.json')];
const rows=`
v01.01|Ein Erwachsener kann selbst entscheiden.|Взрослый человек может решать сам.|Erwachsener|В учебном разговоре речь о совершеннолетнем человеке и его праве решать.|Jugendlicher;Schüler
v01.02|Auf dem alten Foto bist du ein Jugendlicher.|На старой фотографии ты подросток.|Jugendlicher|В учебном альбоме человеку на фотографии шестнадцать. Назовите возрастную группу.|Erwachsener;Ausländer
v01.03|Über meine Jugend erzähle ich später.|О своей юности я расскажу позже.|Jugend|В учебном разговоре человек откладывает рассказ о годах взросления, не о последнем визите.|Geburt;Zukunft
v01.09|Russland ist mein Heimatland.|Россия — моя родная страна.|Heimatland|В учебном представлении говорящий называет страну, откуда он родом.|Ausland;Geburtsdatum
v01.10|Ist dieser Ort für dich Heimat?|Это место для тебя родное?|Heimat|В учебном разговоре важно чувство принадлежности месту, а не гражданство.|Ausland;Jugend
v01.12|In diesem Land bin ich Ausländer.|В этой стране я иностранец.|Ausländer|В учебной анкете говорящий сообщает, что он гражданин другой страны; не свой возраст или профессию.|Erwachsener;Lehrer
x:vergessen|Ich möchte den Termin nicht vergessen.|Я не хочу забыть о встрече.|vergessen|В учебной сцене человек записывает встречу, чтобы не забыть её.|ändern;zeigen
v01.15|Das Foto bleibt privat.|Фотография останется личной.|privat|В учебной сцене снимок не будут распространять за пределами личного круга.|öffentlich;international
v01.18|Sie ist geschieden.|Она в разводе.|geschieden|Только учебная анкета: у женщины был брак, который уже расторгнут.|ledig;verheiratet
v01.20|Diese Erfahrung war wichtig für mich.|Этот опыт был важен для меня.|Erfahrung|В учебном рассказе важным оказалось лично пережитое событие, не план на будущее.|Zukunft;Staatsangehörigkeit
v01.21|Über meine Zukunft entscheide ich selbst.|Своё будущее я решаю сам.|Zukunft|В учебном разговоре речь о предстоящей жизни, не о прошлом.|Jugend;Geburt
v01.24|Möchtest du im Ausland leben?|Ты хочешь жить за границей?|im Ausland leben|В учебном разговоре человек рассматривает постоянную жизнь в другой стране, а не короткий визит.|zu Besuch kommen;nach Hause gehen
x:ändern|Wir können den Plan noch ändern.|Мы ещё можем изменить план.|ändern|В учебной сцене расписание не подходит: его нужно скорректировать.|zeigen;vergessen
x:weg|Ich kenne den Weg zur Schule.|Я знаю дорогу в школу.|Weg|В учебном маршруте говорящий знает, как дойти до школы.|Rest;Lebenslauf
v02.01|Ist er ein Verwandter von dir?|Он твой родственник?|Verwandter|В учебном альбоме нужно узнать семейное родство, а не общую работу или жильё.|Mitbewohner;Kollege
v02.02|Nicht jedes Familienmitglied wohnt hier.|Не каждый член семьи живёт здесь.|Familienmitglied|В учебном разговоре речь обо всех людях одной семьи, без уточнения конкретного родства.|Mitbewohner;Bekannte
v02.04|Das ist ihr Enkel.|Это её внук.|Enkel|В учебной семейной схеме женщина показывает сына своей дочери.|Neffe;Cousin
v02.07|Ist das dein Cousin?|Это твой двоюродный брат?|Cousin|В учебной семейной схеме показан сын тёти собеседника.|Neffe;Enkel
v02.08|Meine Cousine wohnt hier.|Моя двоюродная сестра живёт здесь.|Cousine|В учебной семейной схеме говорящий сообщает о дочери своего дяди.|Nichte;Schwiegermutter
v02.09|Das ist mein Schwiegervater.|Это мой тесть или свёкор.|Schwiegervater|В учебной семейной схеме говорящий представляет отца своего супруга или супруги.|Vater;Großvater
x:hoffentlich|Hoffentlich kommt der Zug pünktlich.|Надеюсь, поезд придёт вовремя.|Hoffentlich|В учебной поездке говорящий надеется на своевременное прибытие, но не знает его наверняка.|Natürlich;Leider
v02.10|Ist das Ihre Schwiegermutter?|Это Ваша тёща или свекровь?|Schwiegermutter|В учебной семейной схеме нужно назвать мать супруга или супруги собеседника.|Mutter;Großmutter
v02.11|Wir besuchen meine Schwiegereltern.|Мы навестим родителей моего супруга или супруги.|Schwiegereltern|В учебном разговоре вместе упоминают обоих родителей супруга или супруги.|Eltern;Großeltern
v02.12|Die Kinder sind Zwillinge.|Дети — близнецы.|Zwillinge|В учебной семейной схеме двое детей родились у одной матери в один день.|Enkel;Cousins
v02.13|Das Paar wartet schon.|Пара уже ждёт.|Paar|В учебной сцене говорят о двух людях как об одной паре, не всей семье.|Familienmitglied;Enkelkind
v02.15|Jan ist ein Bekannter von Artjom.|Ян — знакомый Артёма.|Bekannter|Назовите социальную связь Яна с Артёмом, не приписывая им родство.|Verwandter;Cousin
v02.17|Er ist mein Mitbewohner.|Он мой сосед по жилью.|Mitbewohner|Только учебный пример: два человека делят одну квартиру, не просто соседние дома.|Nachbar;Bekannter
v02.21|Darf ich dir Lena vorstellen?|Можно представить тебе Лену?|vorstellen|В учебной встрече нужно познакомить двух ещё незнакомых людей.|besuchen;einladen
v02.23|Wann können wir uns mit Lena treffen?|Когда мы можем встретиться с Леной?|treffen|В учебном разговоре друзья договариваются о личной встрече.|verstehen;freuen
v02.25|Wir möchten in Kontakt bleiben.|Мы хотим поддерживать связь.|in Kontakt bleiben|В учебном разговоре люди расстаются, но хотят продолжать общаться.|im Ausland leben;zu Hause bleiben
v02.26|Ich möchte mich um die Nachricht kümmern.|Я хочу заняться сообщением.|kümmern|В учебной сцене человек берёт на себя заботу о сообщении: проверить его и передать дальше.|freuen;ärgern
x:kontakt|Ich habe keinen Kontakt zu dieser Firma.|У меня нет связи с этой фирмой.|Kontakt|В учебном разговоре говорящий сообщает, что с организацией не общается.|Rest;Weg
x:rest|Den Rest machen wir morgen.|Остальное сделаем завтра.|Rest|В учебной сцене часть работы готова, оставшуюся часть переносят.|Anfang;Kontakt
x:zettel|Ist das dein Zettel?|Это твоя записка?|Zettel|В учебной сцене нашли небольшой отдельный листок с короткой записью.|Lebenslauf;Pass
g02.2|Lena hat das Fenster aufgemacht.|Лена открыла окно.|aufgemacht|Только учебная сцена: действие с окном уже закончено. Нужен Partizip II.|aufmachen;macht auf
v03.04|Das ist ein hübsches Foto.|Это симпатичная фотография.|hübsches|В учебном разговоре снимок нравится говорящему по внешнему виду; не речь о честности человека.|ehrliches;höfliches
v03.06|Die Jacke ist sehr dick.|Куртка очень толстая.|dick|В учебном описании куртка плотная и объёмная, не тонкая.|dünn;schlank
v03.07|Das Papier ist dünn.|Бумага тонкая.|dünn|В учебном описании лист очень тонкий, почти прозрачный.|dick;schlank
v03.09|Sein Haar ist lockig.|У него кудрявые волосы.|lockig|В учебном описании волосы завиваются кольцами; не вопрос об их цвете.|glatt;blond
v03.10|Ihr Haar ist glatt.|У неё прямые волосы.|glatt|В учебном описании волосы прямые, без кудрей; не вопрос о цвете.|lockig;blond
v03.11|Der Mann hat einen Bart.|У мужчины борода.|Bart|В учебном описании у мужчины волосы на подбородке.|Blick;Stift
v03.16|Diese Antwort war unhöflich.|Этот ответ был невежливым.|unhöflich|В учебном разговоре человека перебили грубым ответом; говорящий критикует манеру общения.|höflich;ehrlich
x:direkt|Sie fragt sehr direkt.|Она спрашивает очень прямо.|direkt|В учебном разговоре человек сразу спрашивает о сути, без обходных фраз.|leise;langsam
x:raten|Ich möchte nicht raten.|Я не хочу гадать.|raten|В учебной сцене данных не хватает. Человек отказывается угадывать.|warten;lesen
v03.18|Er ist nicht faul. Er macht eine Pause.|Он не ленивый. Он делает перерыв.|faul|В учебной сцене перерыв ошибочно приняли за лень. Исправьте оценку.|fleißig;ernst
v03.22|Jan ist heute sehr ernst.|Сегодня Ян очень серьёзен.|ernst|В учебной сцене Ян не шутит и сосредоточен на сложном разговоре.|lustig;faul
v04.02|Die Freude über das Treffen bleibt.|Радость от встречи остаётся.|Freude|Восстановите положительное чувство от встречи, не страх или тревогу.|Angst;Sorge
v04.03|Ich habe Angst vor dem Feuer.|Я боюсь пожара.|Angst|В учебной сцене человек испугался огня, а не просто задумался о нём.|Freude;Idee
v04.04|Diese Sorge lässt mich nicht los.|Это беспокойство меня не отпускает.|Sorge|В учебной сцене человек постоянно тревожится о безопасности друга.|Freude;Geburt
x:diskutieren|Wir können später darüber diskutieren.|Мы можем обсудить это позже.|diskutieren|В учебном разговоре люди хотят обменяться мнениями, а не сразу принять чужой ответ.|raten;weinen
g03.2|Jan musste gestern lange arbeiten.|Вчера Яну пришлось долго работать.|musste|Только учебная сцена: необходимость относится ко вчерашнему дню, а не к сегодня.|muss;müssen
v04.11|Ich bin enttäuscht, nicht wütend.|Я разочарован, а не зол.|enttäuscht|В учебной сцене ожидания не оправдались, но человек не сердится.|zufrieden;entspannt
v04.16|Dieser Stuhl ist bequem.|Этот стул удобный.|bequem|В учебной комнате на новом стуле легко сидеть, спина не устаёт.|unbequem;aufgeregt
x:verschieben|Wir können den Termin verschieben.|Мы можем перенести встречу.|verschieben|В учебной сцене человек не успевает к назначенному времени; встречу оставляют, но на другую дату.|vergessen;beenden
v04.19|Ich freue mich auf den Besuch.|Я с радостью жду визита.|auf|В учебной сцене визит ещё впереди, но человек уже радуется его ожиданию.|über;mit
v04.21|Ich ärgere mich über den Fehler.|Я злюсь из-за ошибки.|ärgere|В учебной сцене ошибка вызывает досаду, а не радость.|freue;treffe
v04.22|Wir lachen nicht über deinen Fehler.|Мы не смеёмся над твоей ошибкой.|lachen|В учебной сцене человека успокаивают: его ошибку не высмеивают.|weinen;ärgern
v04.23|Du darfst weinen.|Ты можешь плакать.|weinen|В учебной сцене друга успокаивают: ему не нужно сдерживать слёзы.|lachen;diskutieren
v04.26|Gute Besserung, Jan!|Выздоравливай, Ян!|Gute Besserung|Только учебная переписка: Ян заболел. Пожелайте выздоровления.|Guten Appetit;Alles Gute zum Geburtstag
x:froh|Ich bin froh, dass du hier bist.|Я рад, что ты здесь.|froh|В учебном разговоре говорящий рад присутствию друга, а не сердится на него.|böse;traurig
`.trim().split('\n');
for(const row of rows){const[k,de,ru,a,c,w]=row.split('|'),key=k.startsWith('x:')?words.find(x=>lemma(x.title)===k.slice(2))?.key:'de.a2.'+k;if(!key)throw Error(k);addPractice('a2',key,de,ru,a,'Уточните смысл реплики: родство, время события, отношение к нему или цель действия. Готовое предложение появится после ответа.',{caption:c,wrong:w.split(';')});}
