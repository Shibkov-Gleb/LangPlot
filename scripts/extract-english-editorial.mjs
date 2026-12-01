import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';

// Input is the non-empty Word paragraphs, one per line, in document order.
const [level, input, staging] = process.argv.slice(2);
assert(['A1', 'B1'].includes(level) && input && staging);
const prefix = level.toLowerCase();
const supportPath = 'content/courses/en-' + prefix + '-language-support.json';
const priorSupport = existsSync(supportPath)
  ? JSON.parse(readFileSync(supportPath, 'utf8'))
  : { lines: [], vocabulary: [] };
const priorTranslations = new Map(
  priorSupport.lines.map((line) => [line.packageId + '\0' + line.sceneId, line]),
);
const pad = (n) => String(n).padStart(3, '0');
const skill = (key) => prefix + '.' + key.toLowerCase();
const lines = readFileSync(input, 'utf8')
  .replace(/^\uFEFF/, '')
  .split(/\r?\n/)
  .filter(Boolean);
const start = lines.findIndex((line) => line.startsWith(level + '   /   УРОК'));
const appendix = lines.indexOf('Грамматический справочник', start);
assert(start > 0 && appendix > start);
const courseTitle = lines[1];
const grammar = new Map();
for (let i = appendix; i < lines.indexOf('Тематическое покрытие', appendix); i++) {
  const rule = /^(G\d\d) (.*)$/.exec(lines[i]);
  if (rule)
    grammar.set(rule[1], {
      title: rule[2],
      meaning: lines[i + 1],
      examples: lines[i + 3].slice(8),
    });
}
assert.equal(grammar.size, 32);
const sections = lines
  .slice(0, start)
  .filter((line, i) => /^\d{1,2} /.test(line) && /^Уроки \d/.test(lines[i + 1]))
  .map((title) => ({ title: title.replace(/^\d+ /, ''), lessons: [] }));
const chapterSize = level === 'A1' ? 27 : 24;
assert.equal(sections.length, level === 'A1' ? 8 : 12);
const finalNumber = sections.length * chapterSize;
const header = new RegExp(
  '^' + level + '   /   УРОК (\\d{3})   /   (?:(R|E|S) [^/]+   /   )?(.*)$',
);
const blocks = new Map();
for (let i = start; i < appendix; ) {
  const match = header.exec(lines[i]);
  assert(match, lines[i]);
  const [, number, ending = '', page] = match;
  const key = number + ending;
  let j = i + 1;
  while (j < appendix && !header.test(lines[j])) j++;
  const block = blocks.get(key) ?? { number: Number(number), ending };
  const portion = lines.slice(i + 1, j);
  if (page === 'ВСТАВКА ПО ПРОШЛОМУ') block.memory = portion.slice(2);
  else if (page === 'ПРАКТИКА И ДЕЙСТВИЕ') block.practice = portion;
  else block.story = portion;
  blocks.set(key, block);
  i = j;
}
const groups = new Map();
const vocabulary = new Map();
for (const [id, block] of blocks) {
  const { story, practice } = block;
  assert(story && practice, id);
  const where = story[1].split(' · ');
  const g = story.findIndex((line) => /^(?:Модель|Повтор модели) G\d\d /.test(line));
  const grammarKey = story[g].match(/G\d\d/)[0];
  const raw = story[g + 2].split(/\s+Варианты:\s*/);
  const hint = story[g + 3].match(/^Подсказка: (.*?) Ключ: (.*?) Скажите или прочтите/);
  assert(raw.length === 2 && hint, id + ': ' + story[g + 2]);
  const options = [...new Set(raw[1].split(' / '))];
  const answer =
    options.find((option) => option === hint[2]) ??
    options.find((option) => option + '.' === hint[2]);
  assert(answer, id + ': ' + hint[2] + ' / ' + options.join(' / '));
  const own = story.indexOf('Свой ответ');
  const choicesAt = practice.indexOf('Поступок');
  const contactAt = practice.indexOf('Короткий контакт');
  const vocabularyTopic = /^Слова (V\d{2}) (.*)$/.exec(practice[0]);
  if (vocabularyTopic) groups.set(vocabularyTopic[1], vocabularyTopic[2]);
  const newWords = [];
  for (const line of practice.slice(0, choicesAt)) {
    const word = /^(V\d{2}\.\d{2})\s+(.+?) — (.+)$/.exec(line);
    if (!word) continue;
    const [, key, title, meaning] = word;
    assert(!vocabulary.has(key), key);
    vocabulary.set(key, { key: skill(key), kind: 'word', title, meaning });
    newWords.push(key);
  }
  const recap = practice.find((line) => line.startsWith('Ключ: V'));
  const returns = [...(recap?.matchAll(/(?:^Ключ: |; )(V\d{2}\.\d{2}) /g) ?? [])].map(
    (match) => match[1],
  );
  const cast = story.slice(story.indexOf('Сцена') + 1, g - 1).map((line) => {
    const match = /^(.+?) {2,}(.+)$/.exec(line);
    assert(match, id + ': ' + line);
    return { speaker: match[1], text: match[2] };
  });
  const decisions = [];
  for (let i = choicesAt + 1; i < contactAt; i += 2) {
    const match = /^([ABC])\s+(.*?) → (.+)$/.exec(practice[i]);
    assert(match && practice[i + 1], id + ': ' + practice[i]);
    decisions.push({
      letter: match[1],
      text: match[2].replace(/^[RES] — /, ''),
      response: match[3],
      consequence: practice[i + 1],
    });
  }
  const contact = practice[contactAt + 1];
  const wrap = practice.find((line) => line.startsWith('Далее.'));
  assert(
    contact &&
      practice[contactAt + 2]?.startsWith('Старт: ') &&
      wrap &&
      own > g &&
      decisions.length >= 2,
    id,
  );
  const opening = practice[contactAt + 2].slice(7);
  const pair = /^После A: “(.+)” После B: “(.+)”$/.exec(opening);
  assert(!opening.startsWith('После A:') || pair, id + ': ' + opening);
  Object.assign(block, {
    title: story[0].replace(/^\d+ /, ''),
    place: where[0],
    time: where.slice(1, -1).join(' · '),
    duration: where.at(-1),
    stage: story.slice(2, story.indexOf('Сцена')).join('\n'),
    cast,
    listening: story[g - 1].replace(/^Слух и произношение\. /, ''),
    grammarKey,
    rule: story[g + 1],
    prompt: raw[0],
    options,
    answer,
    hint: hint[1],
    ownPrompt: story[own + 1],
    model: story[own + 2].replace(/^Один подходящий ответ: /, ''),
    writing: story.slice(own + 3),
    vocabularyTopic: vocabularyTopic?.[1],
    newWords,
    returns,
    decisions,
    contact,
    openings: pair ? [pair[1], pair[2]] : [opening, opening],
    wrap: wrap.replace(/^Далее\. /, ''),
  });
}
assert.equal(vocabulary.size, level === 'A1' ? 842 : 1160);
assert.equal(blocks.size, finalNumber + (level === 'B1' ? 12 : 0));
mkdirSync(staging,{recursive:true});writeFileSync(staging+'/source.json',JSON.stringify({level,title:courseTitle,grammar:Object.fromEntries(grammar),vocabulary:[...vocabulary.values()],blocks:[...blocks.values()]},null,2)+'\n');console.log(level,blocks.size);
