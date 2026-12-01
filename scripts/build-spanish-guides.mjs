import fs from 'node:fs';
import assert from 'node:assert/strict';
import { notes, tables } from './spanish-grammar-notes.mjs';
const read = (path) => JSON.parse(fs.readFileSync(path, 'utf8'));
const translated = read('.local/spanish-courses/translations.json');
const manual = fs.existsSync('.local/spanish-courses/manual.json')
  ? read('.local/spanish-courses/manual.json')
  : {};
for (const level of ['A1', 'A2', 'B1']) {
  const data = read(`.local/spanish-courses/${level}.json`);
  assert.equal(notes[level].length, data.grammar.length);
  const grammar = data.grammar.map((g, i) => {
    const recall = /^Повтор без подсказки: (.+) Ключ: (.+)\.$/.exec(g.recall);
    const question = recall[1].replace(/\.$/, ''),
      answer = recall[2],
      tail = question.slice(question.lastIndexOf(': ') + 2);
    const wrong = tail.split(' / ').find((x) => x !== answer) ?? '—';
    const table = tables[level + '.' + g.id] ?? [
      ['Элемент', 'Что проверить'],
      ['Значение и рамка', g.explanation],
      ['Контекст самостоятельного ответа', question],
      ['Форма по этому контексту', answer],
    ];
    const examples = g.models.map((text) => ({
      en: text,
      ru: manual[text] ?? translated[text],
      explanation: 'Учебный пример конструкции; он не является новой уликой сюжета.',
    }));
    return {
      key: 'es.' + level.toLowerCase() + '.' + g.id.toLowerCase(),
      title: g.title,
      overview: g.explanation,
      sections: [
        {
          title: 'Значение, выбор формы и ограничения',
          paragraphs: [notes[level][i]],
          examples: [],
        },
        {
          title: 'Как построить фразу',
          paragraphs: [
            'Прочитайте модель целиком. Определите действующее лицо, связь между частями и выбранную временную перспективу. Затем сравните форму с таблицей.',
          ],
          table: { headers: table[0], rows: table.slice(1) },
          examples: [],
        },
        {
          title: 'Разбор примеров',
          paragraphs: [
            'Сравните испанскую фразу с переводом. Найдите именно ту часть, которая выражает изучаемое правило; перевод отдельных слов не заменяет понимание конструкции.',
          ],
          examples,
        },
        {
          title: 'Самостоятельная проверка',
          paragraphs: [
            question,
            'Сначала ответьте без открытого правила. Для данного контекста верный вариант — ' +
              answer +
              '. Затем замените одного участника или обстоятельство, сохранив смысл конструкции.',
          ],
          examples: [],
        },
      ],
      mistakes: [
        {
          wrong,
          right: answer,
          explanation:
            'Это сравнение относится к конкретному заданию: ' + question + ' ' + notes[level][i],
        },
      ],
      recap: [
        'Сформулируйте, какое значение должна передать фраза.',
        'Проверьте лицо, число, форму и управление по таблице.',
        'Скажите исправленный вариант целиком и придумайте короткий собственный пример.',
      ],
    };
  });
  fs.writeFileSync(
    `content/courses/es-${level.toLowerCase()}-study-guide.json`,
    JSON.stringify(
      { version: 1, grammar, lessons: read(`.local/spanish-courses/${level}-study.json`) },
      null,
      2,
    ) + '\n',
  );
}
