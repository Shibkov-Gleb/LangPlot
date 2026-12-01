import{read,write}from'./german-intensive-data.mjs';import{addPractice}from'./german-intensive-authoring.mjs';
const root='content/editorial/de-a2-v4/',data=read(root+'dialogue-additions.json');
const blocks={
29:[['artjom','Das Rezept ist älter als meine Zeichnung. Wir müssen die Besitzerin nach dem Papier fragen.','Рецепт старше моего рисунка. Нужно спросить хозяйку о бумаге.']],
35:[['nora','Das Mineralwasser ist für dich. Mit Kohlensäure oder lieber still?','Минеральная вода для тебя. С газом или лучше без?'],['michail','Ohne Kohlensäure, bitte. Und nichts mehr zu essen. Ich bin satt.','Без газа, пожалуйста. И больше ничего из еды. Я сыт.']],
39:[['michail','Hier hängt sogar ein Kostüm. Das gehört sicher nicht mir.','Здесь даже висит женский костюм. Он точно не мой.'],['lena','Das ist von der Besitzerin. Deine Kleidung liegt auf dem Bett.','Он хозяйкин. Твоя одежда лежит на кровати.'],['michail','Der Regenmantel bleibt also bei mir. Draußen regnet es noch.','Значит, дождевик останется со мной. На улице ещё дождь.'],['lena','Ja. Die Shorts kannst du hier trocknen lassen. Deine Unterwäsche habe ich nicht angefasst.','Да. Шорты можно оставить здесь сушиться. Твоё нижнее бельё я не трогала.'],['michail','Und diese Strumpfhose?','А эти колготки?'],['lena','Meine. Wir sollten wirklich zwei verschiedene Stühle nehmen.','Мои. Нам и правда стоит взять два разных стула.'],['michail','Damit ich nicht in Uniform zum Gespräch gehe.','Чтобы я не пошёл на беседу в форме.'],['lena','Ein fremder Pullover ist noch keine Uniform. Aber er gehört auch nicht dir.','Чужой свитер ещё не форма. Но он тоже не твой.']],
41:[['artjom','Der Stiefel ist trocken, aber du wolltest die Turnschuhe.','Сапог сухой, но ты хотел кроссовки.'],['michail','Ja. Die Hausschuhe bleiben hier. Kannst du mir den Gürtel reichen?','Да. Тапочки остаются здесь. Можешь передать мне ремень?'],['artjom','Hier. Schal und Mütze liegen an der Tür. Ein Handschuh fehlt noch.','Вот. Шарф и шапка лежат у двери. Одной перчатки ещё не хватает.'],['michail','In meiner Tasche. Ich habe alles einzeln versteckt und es Vorbereitung genannt.','В моём кармане. Я всё по отдельности спрятал и назвал это подготовкой.']],
42:[['lena','Mein Schmuck ist kein Beweis. Auch dieser Ohrring hat dieselbe Farbe.','Мои украшения — не доказательство. Даже эта серьга такого же цвета.'],['michail','Und die Halskette glänzt im Licht genauso. Die Farbe reicht also nicht.','И ожерелье так же блестит на свету. Значит, цвета недостаточно.'],['lena','Du musst den Ring auch nicht anprobieren. Er passt dir nicht, und wir suchen keinen passenden Ring.','Кольцо тоже не нужно примерять. Оно тебе не подходит по размеру, и мы не ищем подходящее кольцо.']],
43:[['seller','Gestreift, kariert oder einfarbig? Auf dem Foto sehe ich es nicht gut.','В полоску, в клетку или однотонный? На фотографии я плохо вижу.'],['michail','Gestreift. So bunt war die Jacke nicht. Eher hell.','В полоску. Такой разноцветной куртка не была. Скорее светлой.'],['seller','Das hier ist modisch. Und dieser Stoff ist praktisch, wenn Sie viel draußen sind.','Вот это модно. А эта ткань практична, если вы часто бываете на улице.'],['jan','Wir kaufen keine neue Jacke. Auch wenn sie schick aussieht.','Мы не покупаем новую куртку. Даже если она элегантно выглядит.']],
44:[['jan','Der Griff ist aus Metall. Ob es Gold ist, weißt du nicht vom Foto.','Ручка из металла. Золото ли это, по фотографии не узнаешь.'],['michail','Gold wäre für eine Transportkiste seltsam. Aber seltsam ist noch kein Beweis.','Золото было бы странным материалом для транспортного ящика. Но странность ещё не доказательство.'],['jan','Die dunkle Decke innen könnte Wolle sein. Außen war ein Stoff aus Baumwolle.','Тёмное одеяло внутри может быть шерстяным. Снаружи была хлопковая ткань.'],['lena','Und das Stück Leder am Griff?','А кусок кожи на ручке?'],['jan','Zum Tragen. Mehr kann ich dazu heute nicht sagen.','Чтобы носить. Больше я об этом сегодня сказать не могу.']],
45:[['michail','Der Knopf sieht wie Silber aus. Zum Glück drückt er nicht auf die Schulter.','Пуговица выглядит как серебряная. К счастью, она не давит на плечо.'],['lena','Die Farbe sagt nichts über die Qualität. Ist die Naht hart?','Цвет ничего не говорит о качестве. Шов жёсткий?'],['michail','Nein, weich. Der alte Kleiderbügel war aus Holz, der hier ist aus Metall.','Нет, мягкий. Старая вешалка была деревянной, эта металлическая.'],['lena','Auch auf einem guten Bügel kann eine Jacke von schlechter Qualität hängen.','Даже на хорошей вешалке может висеть куртка плохого качества.'],['michail','Dann will ich eine von guter Qualität, nicht nur einen schönen Knopf.','Тогда хочу качественную куртку, а не только красивую пуговицу.']]
};
for(const[n,rows]of Object.entries(blocks)){const old=data[n]??[];for(const row of rows)if(!old.some(l=>l[1]===row[1]))old.push(row);data[n]=old;}write(root+'dialogue-additions.json',data);
const rows=`
x28.rufen|Bitte nicht so laut rufen. Ich höre dich.|Пожалуйста, не кричи так громко. Я тебя слышу.|rufen|В учебной комнате собеседник зовёт друга слишком громко. Нужно назвать это действие.|bügeln;mieten
x29.die-idee-n|Das ist eine gute Idee, aber noch kein Plan.|Это хорошая идея, но ещё не план.|Idee|В учебном обсуждении появилась новая мысль. Подробных шагов ещё нет.|Etage;Portion
x32.echt|Ist diese Unterschrift echt?|Эта подпись настоящая?|echt|В учебной проверке выясняют подлинность подписи, а не её размер или возраст.|groß;frisch
v12.21|Ich bestelle eine Flasche Mineralwasser.|Я заказываю бутылку минеральной воды.|Mineralwasser|В учебном кафе заказывают воду из минерального источника.|Sahne;Soße
v12.22|Möchtest du Wasser mit Kohlensäure?|Хочешь воду с газом?|mit Kohlensäure|В учебном заказе нужна вода с пузырьками.|ohne Kohlensäure;mit Honig
v12.23|Für mich bitte stilles Wasser.|Мне, пожалуйста, негазированную воду.|stilles|В учебном кафе человек просит воду без газа.|süßes;scharfes
v12.24|Danke, ich bin schon satt.|Спасибо, я уже сыт.|satt|В учебном разговоре после обеда больше не хочется есть.|roh;allergisch
v08.02|Der Anzug hängt im Schrank.|Костюм висит в шкафу.|Anzug|В учебной гардеробной мужские пиджак и брюки составляют комплект.|Schlafanzug;Regenmantel
v08.03|Sie trägt ein Kostüm zur Konferenz.|Она надевает женский костюм на конференцию.|Kostüm|В учебном описании женщина надевает комплект из жакета и юбки.|Anzug;Schal
v08.04|Er muss bei der Arbeit eine Uniform tragen.|На работе он должен носить форму.|Uniform|В учебном описании одежда одинакова у всех сотрудников службы.|Halskette;Mütze
v08.06|Bei diesem Wetter nehme ich meinen Regenmantel.|В такую погоду я возьму свой дождевик.|Regenmantel|В учебном прогнозе сильный дождь. Нужна верхняя одежда с защитой от воды.|Schlafanzug;Gürtel
v08.08|Im Sommer trage ich gern Shorts.|Летом я люблю носить шорты.|Shorts|В учебном описании одежда похожа на брюки, но заканчивается выше колен.|Stiefel;Handschuhe
v08.09|Die Strumpfhose ist noch nass.|Колготки ещё мокрые.|Strumpfhose|В учебной сцене сушат тонкую облегающую одежду, закрывающую ноги и ступни.|Uniform;Halskette
v08.10|Meine Unterwäsche ist in der kleinen Tasche.|Моё нижнее бельё в маленькой сумке.|Unterwäsche|В учебной поездке отдельно упаковали вещи, которые надевают непосредственно под одежду.|Regenjacke;Mütze
v08.11|Zum Schlafen brauche ich meinen Schlafanzug.|Для сна мне нужна пижама.|Schlafanzug|В учебной поездке ищут комплект для сна, не для выхода на улицу.|Anzug;Regenmantel
v08.13|Dieser Stiefel ist noch feucht.|Этот сапог ещё влажный.|Stiefel|В учебной прихожей сушат обувь с высоким голенищем.|Hausschuh;Turnschuh
v08.14|Im Sommer nehme ich Sandalen mit.|Летом я беру с собой сандалии.|Sandalen|В учебном багаже открытая обувь с ремешками.|Stiefel;Handschuhe
v08.15|Bitte zieh im Haus die Hausschuhe an.|Пожалуйста, надень в доме тапочки.|Hausschuhe|В учебном доме уличную обувь меняют на домашнюю.|Stiefel;Turnschuhe
v08.16|Der Gürtel ist zu kurz.|Ремень слишком короткий.|Gürtel|В учебной примерке кожаная полоса с пряжкой не сходится на талии.|Schal;Vorhang
v08.17|Ich brauche einen warmen Schal.|Мне нужен тёплый шарф.|Schal|В учебной поездке нужно закрыть шею от холода.|Ring;Gürtel
v08.18|Ich finde nur einen Handschuh.|Я нахожу только одну перчатку.|Handschuh|В учебной прихожей из пары вещей для рук осталась одна.|Ohrring;Turnschuh
v08.19|Wo ist meine Mütze?|Где моя шапка?|Mütze|В учебной сцене перед выходом ищут тёплый головной убор без полей.|Uniform;Unterwäsche
v08.20|Der Schmuck bleibt im Zimmer.|Украшения остаются в комнате.|Schmuck|В учебной поездке кольца, серьги и цепочки оставляют дома. Нужно общее название.|Stoff;Regenmantel
v08.21|Der Ring ist mir zu klein.|Кольцо мне мало.|Ring|В учебном магазине украшение не надевается на палец.|Ohrring;Gürtel
v08.22|Ein Ohrring liegt unter dem Tisch.|Под столом лежит одна серьга.|Ohrring|В учебной комнате потерялось одно украшение для уха.|Ring;Schal
v08.23|Sie trägt eine Halskette.|Она носит ожерелье.|Halskette|В учебном описании украшение лежит вокруг шеи.|Mütze;Unterwäsche
v08.25|Diese Schuhe passen mir nicht.|Эта обувь мне не подходит по размеру.|passen|В учебной примерке обувь жмёт: речь о соответствии размера человеку.|schmecken;fehlen
v08.26|Kann ich die Jacke anprobieren?|Можно примерить куртку?|anprobieren|В учебном магазине вещь нужно надеть, чтобы проверить размер.|aufbewahren;einfrieren
v09.01|Diese Farben sind gerade in Mode.|Эти цвета сейчас в моде.|Mode|В учебном разговоре говорят о том, что сейчас принято носить.|Miete;Portion
v09.02|Die Jacke sieht modisch aus.|Куртка выглядит модно.|modisch|В учебном отзыве куртка соответствует последним тенденциям, хотя неудобна.|praktisch;weich
v09.03|Die große Tasche ist sehr praktisch.|Большая сумка очень практичная.|praktisch|В учебном отзыве ценят удобство вещи для дела, а не её модность.|modisch;kariert
v09.04|Für das Fest möchte ich etwas Schickes.|Для праздника я хочу что-нибудь нарядное.|Schickes|В учебном магазине нужна элегантная вещь. После etwas прилагательное выступает как существительное.|Rohes;Tiefgekühltes
v09.05|Das gestreifte Hemd ist sauber.|Полосатая рубашка чистая.|gestreifte|В учебной гардеробной выбирают рубашку с параллельными полосами.|karierte;einfarbige
v09.06|Ich suche den karierten Schal.|Я ищу шарф в клетку.|karierten|В учебном шкафу ищут узор из пересекающихся полос, образующих квадраты.|gestreiften;einfarbigen
v09.07|Die Jacke ist einfarbig.|Куртка однотонная.|einfarbig|В учебном описании вся вещь одного цвета, без узора.|bunt;kariert
v09.08|Das Tuch ist sehr bunt.|Платок очень разноцветный.|bunt|В учебном описании на ткани много разных ярких цветов.|einfarbig;weich
v09.09|Ich nehme lieber den hellen Stoff.|Я лучше возьму светлую ткань.|hellen|В учебном магазине выбирают бледный цвет, близкий к белому.|dunklen;harten
v09.10|Der dunkle Mantel hängt an der Tür.|Тёмное пальто висит у двери.|dunkle|В учебной прихожей ищут пальто почти чёрного цвета.|helle;weiche
v09.11|Das Hemd ist aus Baumwolle.|Рубашка из хлопка.|Baumwolle|В учебном магазине ткань сделана из волокон хлопчатника.|Wolle;Leder
v09.12|Der Pullover ist aus Wolle.|Свитер из шерсти.|Wolle|В учебном магазине свитер связан из овечьей пряжи.|Baumwolle;Metall
v09.13|Die Tasche ist aus Leder.|Сумка из кожи.|Leder|В учебном магазине материал сумки — обработанная животная кожа.|Holz;Wolle
v09.14|Dieser Stoff ist zu dünn für einen Mantel.|Эта ткань слишком тонкая для пальто.|Stoff|В учебном магазине выбирают материал, из которого сошьют одежду.|Schmuck;Knoblauch
v09.15|Die Flasche ist aus Plastik.|Бутылка из пластмассы.|Plastik|В учебной сортировке материал бутылки лёгкий, синтетический, не металлический.|Metall;Holz
v09.16|Der Tisch ist aus Holz.|Стол из дерева.|Holz|В учебном описании стол изготовлен из материала, полученного из дерева.|Gold;Leder
v09.17|Der Griff ist aus Metall.|Ручка из металла.|Metall|В учебном описании ручка из стали. Нужна общая категория материала.|Holz;Baumwolle
v09.18|Ist der Ring aus Gold?|Кольцо золотое?|Gold|В учебном магазине проверяют жёлтый драгоценный металл.|Silber;Plastik
v09.19|Diese Kette ist aus Silber.|Эта цепочка из серебра.|Silber|В учебном магазине проверяют светлый драгоценный металл, не золото.|Gold;Wolle
v09.21|Der Stuhl ist mir zu hart.|Для меня стул слишком жёсткий.|hart|В учебной комнате сиденье почти не прогибается и давит.|weich;bunt
v09.22|Diese Hose ist zu eng.|Эти брюки слишком тесные.|eng|В учебной примерке брюки сдавливают талию.|weich;kariert
v09.24|Der Preis sagt nicht alles über die Qualität.|Цена не говорит всего о качестве.|Qualität|В учебном магазине сравнивают прочность, изготовление и надёжность вещи в целом.|Portion;Bedienung
v09.25|Die Bank ist aus Holz, der Griff aus Metall.|Скамейка из дерева, ручка из металла.|aus|В учебном описании называют материал изготовления.|gegen;ohne
v09.27|Ich möchte Schuhe von guter Qualität.|Я хочу обувь хорошего качества.|von guter Qualität|В учебном магазине ищут добротно сделанную вещь, не просто дешёвую.|mit Kohlensäure;gegen Nüsse
g13.2|Mit warmer Kleidung geht es besser.|В тёплой одежде легче.|warmer|В учебной фразе после mit нужен Dativ женского рода, артикля нет.|warme;warmen
g14.1|Welchen Mantel möchtest du anprobieren?|Какое пальто ты хочешь примерить?|Welchen|В учебном магазине спрашивают о предмете мужского рода — прямом дополнении.|Welcher;Welchem
`.trim().split('\n');
for(const row of rows){const[k,de,ru,a,caption,wrong]=row.split('|');addPractice('a2','de.a2.'+k,de,ru,a,'Определите предмет, материал или назначение в этой ситуации. В грамматике проверьте род, падеж и наличие артикля.',{caption,wrong:wrong.split(';')});}
