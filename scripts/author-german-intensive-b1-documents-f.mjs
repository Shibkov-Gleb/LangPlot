import{translateDocuments}from'./german-intensive-document-sheet.mjs';import{read}from'./german-intensive-data.mjs';import{batch}from'./german-intensive-batch.mjs';const b=batch('b1');
translateDocuments('b1',`
u101-document|Подтверждено: два заселённых дома, один безопасный выход. Не подтверждено: связь за складом.
u102-document|Доступ только через жителей. Не передавать личные данные. Помощь без регистрации в политической группе.
u103-document|Старое: два дома сегодня не получат доставку. Новое: снабжение обеспечено. На обоих одно время.
u104-document|Заказ подтверждён. Доставка не прибыла. Три независимых домашних хозяйства подтверждают срыв.
u105-document|Эва подтверждает подпись. Пострадавшие подтверждают последствия. Позднейшая помощь не снимает ответственности.
u106-document|Напечатано: руководство знает единственный безопасный путь. Добавлено: утверждение требует проверяемых оснований.
u107-document|Временное правило. Продление без согласия. Помощь только за послушание. Исключение критиков. Постоянная центральная власть.
u108-document|Мара подтверждает передачу. Обещанная помощь её дочери не была гарантирована. Пострадавшие сами решают вопрос контакта.
u109-document|Подтвердить прибытие. Проверить защиту. Подтвердить закрепление. Только после этого закрыть старую связь.
u110-document|Два недостающих узла подтверждены независимыми источниками. Центральная структура сети сверена с архивом.
u111-document|Нет общей безнаказанности за сотрудничество. Индивидуальная проверка действий и ответственности. Защита свидетелей.
u112-document|Карта узлов, структура приказов, процедура защиты и показания свидетелей подтверждены. Ответственность Эвы и Мары зафиксирована. Возвращение в 2042 год подготовлено.
`,'F');
const u=read('content/editorial/de-b1-v4/units.json'),old=id=>u.flatMap(u=>u.nodes).find(s=>s.id===id).text;
b.edit('u83-document',old('u83-document'),'Kontur von älterem Artjom gegründet. Tötung des jungen Kornev verboten. Informationen stark zentralisiert. Archivaufnahme aus einer anderen Geschichte. Der heutige Artjom hat diese Befehle nicht gegeben.','«Контур» основан старшим Артёмом. Убийство молодого Корнева запрещено. Информация сильно централизована. Архивная запись из другой истории. Нынешний Артём не отдавал этих приказов.');
b.edit('u59-document',old('u59-document'),'Grund, Anwendung, mögliche Beschwerden und Rückfrageweg. Offene Fragen mit dem medizinischen Team klären.','Причина, применение, возможные жалобы и способ уточнить. Выяснить открытые вопросы с медицинской командой.');
b.edit('u112-documentb',u.find(a=>a.source===112&&a.route==='F').nodes.find(s=>s.id==='u112-document').text,'Knotenkarte, Befehlsstruktur, Schutzverfahren und Zeugenaussagen bestätigt. Verantwortung von Eva und Mara dokumentiert. Rückkehr nach 2042 vorbereitet.','Карта узлов, структура приказов, процедура защиты и показания свидетелей подтверждены. Ответственность Эвы и Мары зафиксирована. Возвращение в 2042 год подготовлено.',{route:'F'});
