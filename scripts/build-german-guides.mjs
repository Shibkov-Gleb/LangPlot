import fs from 'node:fs';
import assert from 'node:assert/strict';
import { explanations, tables } from './german-grammar-notes.mjs';
const read = (path) => JSON.parse(fs.readFileSync(path, 'utf8'));
const translations = read('.local/german-courses/translations.json');
const manual = fs.existsSync('.local/german-courses/manual-translations.json')
  ? read('.local/german-courses/manual-translations.json')
  : {};
for (const level of ['A1', 'A2', 'B1']) {
  const data = read(`.local/german-courses/${level}.json`);
  assert.equal(explanations[level].length, 32);
  const grammar = [];
  for (const [i, rule] of data.grammar.entries()) {
    const fields = explanations[level][i].split('|');
    assert.equal(fields.length, 7, level + rule.id);
    const [use, construction, contrast, wrong, right, why, check] = fields;
    const table = tables[level + '.' + (i + 1)] ?? [
      ['Что проверить', 'Опора'],
      ['Значение', use],
      ['Форма и порядок', construction],
      ['Различие', contrast],
    ];
    const sections = [
      { title: 'Когда и зачем использовать', paragraphs: [use, contrast], examples: [] },
      {
        title: 'Как построить фразу',
        paragraphs: [construction],
        table: { headers: table[0], rows: table.slice(1) },
        examples: [],
      },
      ...rule.steps.map((step, j) => ({
        title:
          'Шаг ' + (j + 1) + ' · ' + (j === 0 ? 'основная модель' : 'дополнение и границы правила'),
        paragraphs: [step.explanation],
        examples: [
          {
            en: step.example,
            ru: manual[step.example] ?? translations[step.example],
            explanation: step.explanation,
          },
        ],
      })),
      {
        title: 'Проверка на контрасте',
        paragraphs: [why],
        examples: [
          {
            en: right,
            ru: manual[right] ?? translations[right] ?? why,
            explanation: 'Сравните с ошибочным вариантом ниже.',
          },
        ],
      },
    ];
    for (const [j, step] of rule.steps.entries())
      grammar.push({
        key: 'de.' + level.toLowerCase() + '.' + rule.id.toLowerCase() + '.' + (j + 1),
        title: rule.title,
        overview: use,
        sections,
        mistakes: [{ wrong, right, explanation: why }],
        recap: [
          check,
          'Составьте собственный пример и измените в нём одного участника или обстоятельство.',
          'Сравните форму с таблицей и повторите исправленное предложение целиком.',
        ],
      });
  }
  fs.writeFileSync(
    `content/courses/de-${level.toLowerCase()}-study-guide.json`,
    JSON.stringify(
      { version: 1, grammar, lessons: read(`.local/german-courses/${level}-lesson-topics.json`) },
      null,
      2,
    ) + '\n',
  );
}
