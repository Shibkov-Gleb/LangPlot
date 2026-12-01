import{batch}from'./german-intensive-batch.mjs';import{sheet}from'./german-intensive-drill-sheet.mjs';const b=batch('b1');
b.reviews(`
g23.1|Es ist wichtig, den Namen zu wiederholen.|Важно повторить имя.|zu wiederholen|Выберите инфинитивную группу с zu после оценки действия.|wiederholen;wiederholt
g28.2|Die Quelle zu nennen ist nötig.|Назвать источник необходимо.|Die Quelle zu nennen|Инфинитивная группа сама занимает место подлежащего.|Es die Quelle zu nennen;Die Quelle nennen zu
g32.2|Sie wartet, statt allein weiterzugehen.|Она ждёт вместо того, чтобы идти дальше одна.|wartet, statt|Инфинитивная группа со statt отделяется запятой.|wartet statt;wartet: statt
`);
sheet('b1',`x58.die-infektion|Bei Verdacht auf eine Infektion untersucht die Ärztin die Person und fragt nach Beschwerden.|При подозрении на инфекцию врач обследует человека и спрашивает о жалобах.|Infektion|Kaution;Garderobe`);
