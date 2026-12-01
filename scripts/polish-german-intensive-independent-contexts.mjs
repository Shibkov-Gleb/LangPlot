import{sheet}from'./german-intensive-drill-sheet.mjs';import{batch}from'./german-intensive-batch.mjs';
sheet('a1','v06.27|Ein Jahr hat zwölf Monate.|В году двенадцать месяцев.|Jahr|Tag;Monat|Назовите период, включающий все двенадцать месяцев.');
batch('a1').reviews('v06.27|Das Jahr beginnt im Januar.|Год начинается в январе.|Jahr|Реконструкция записи календаря.|Tag;Monat');
sheet('a2',`
v23.05|Die Sitzung mit allen Kollegen beginnt um neun.|Заседание со всеми коллегами начинается в девять.|Sitzung|Küche;Frage|В рабочем календаре указано заседание сотрудников, а не помещение.
v23.08|Bitte bringen Sie die Unterlage mit; wir brauchen das schriftliche Dokument.|Пожалуйста, принесите документ: нам нужны письменные сведения.|Unterlage|Tasse;Flasche|В учебном разговоре просят документ для проверки.
v23.10|Die Datei ist im Computer gespeichert und kann geöffnet werden.|Файл сохранён в компьютере, и его можно открыть.|Datei|Tasse;Flasche|В учебной сцене речь о цифровом документе.
`);
batch('a2').reviews(`
v23.05|Die nächste Sitzung ist am Freitag.|Следующее заседание в пятницу.|Sitzung|Рабочий календарь: встреча сотрудников.|Küche;Frage
v23.08|Wo soll ich die Unterlage abgeben?|Куда мне сдать документ?|Unterlage|Передача письменного документа.|Tasse;Flasche
v23.10|Kannst du die Datei an meine E-Mail anhängen?|Можешь прикрепить файл к моему письму?|Datei|Нужно передать цифровой документ.|Tasse;Flasche
`);
