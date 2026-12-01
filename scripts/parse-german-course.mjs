import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';

// Source: non-empty OOXML paragraphs in document order. Editor instructions
// are parsed as data and never sent to the learner or evaluated as code.
for (const level of ['A1', 'A2', 'B1']) {
  const lines = readFileSync(`.local/german-courses/${level}.txt`, 'utf8')
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .filter(Boolean);
  const starts = lines.flatMap((line, i) =>
    [`СЦЕНА И ВЫБОР   /   ${level}`, `УСЛОВНЫЙ СЦЕНАРИЙ IV   /   ${level}`].includes(line)
      ? [i]
      : [],
  );
  const end = lines.lastIndexOf('Полные эпилоги');
  const grammarStart = lines.lastIndexOf('Грамматический указатель');
  assert(starts.length && end > starts.at(-1) && grammarStart > end);
  const grammar = [];
  for (let i = grammarStart + 1; i < lines.length; i++) {
    const match = /^(G\d{2})  (.+)$/.exec(lines[i]);
    if (!match) continue;
    const rule = { id: match[1], title: match[2], steps: [] };
    for (let j = i + 1; /^Шаг \d/.test(lines[j]); j += 3) {
      rule.steps.push({ location: lines[j], explanation: lines[j + 1], example: lines[j + 2] });
    }
    grammar.push(rule);
  }
  const blocks = starts.map((start, idx) => {
    const conditional = lines[start].startsWith('УСЛОВНЫЙ');
    const raw = lines.slice(start + 1, starts[idx + 1] ?? end);
    if (!conditional && lines[starts[idx + 1]]?.startsWith('УСЛОВНЫЙ')) {
      const shared = lines.slice(starts[idx + 1] + 1, starts[idx + 2] ?? end);
      const at = shared.findIndex((line) => /^УРОК .+   \/   ДОКУМЕНТ И СЛОВА$/.test(line));
      assert(at > 0, raw[0]);
      raw.push(
        ...shared
          .slice(at)
          .filter(
            (line) =>
              line !== 'Переписка и документ для состояния IV' &&
              !line.startsWith('В состоянии IV вместо обычного документа используется: '),
          ),
      );
    }
    const header = /^(\d+)([А-Я]?)  (.+)$/.exec(raw[0]);
    assert(header, raw[0]);
    const documentAt = raw.findIndex((line) => /^УРОК .+   \/   ДОКУМЕНТ И СЛОВА$/.test(line));
    const memoryAt = raw.findIndex((line) => /^УРОК .+   \/   ПАМЯТЬ И РАЗГОВОР$/.test(line));
    assert(documentAt > 0 && memoryAt > documentAt, raw[0]);
    const scene = raw.slice(1, documentAt);
    const listening = scene.indexOf('Прослушать и проверить');
    const decision = scene.indexOf('Поступок игрока');
    const castStart = scene.findIndex((line) => /^.+? {3}.+$/.test(line));
    assert(castStart >= 0 && listening > castStart && decision > listening, raw[0]);
    const dialogue = scene
      .slice(castStart, listening)
      .filter((line) => /^.+? {3}.+$/.test(line))
      .map((line) => {
        const match = /^(.+?) {3}(.+)$/.exec(line);
        assert(match, raw[0] + ': ' + line);
        return { speaker: match[1], text: match[2] };
      });
    const decisions = [];
    for (let i = decision + 1; /^[АБВ] {3}/.test(scene[i]); i += 3) {
      decisions.push({
        letter: scene[i][0],
        text: scene[i].slice(4),
        reply: scene[i + 1].replace(/^Ответ {3}/, ''),
        consequence: scene[i + 2],
      });
    }
    assert(decisions.length >= 2, raw[0]);
    const doc = raw.slice(documentAt + 1, memoryAt);
    const memory = raw.slice(memoryAt + 1);
    const documentEnd = doc.indexOf('Работа с документом');
    const words = [];
    for (let i = 0; i < doc.length; i++) {
      const match = /^(V\d{2}\.\d{2})  ([АР])  (.+?) — (.+)$/.exec(doc[i]);
      if (match)
        words.push({
          id: match[1],
          mode: match[2],
          title: match[3],
          meaning: match[4],
          example: doc[i + 1],
        });
    }
    const practiceStart = doc.indexOf('Первичная практика');
    const keysAt = doc.indexOf('Ключи и помощь редактору');
    const keys = new Map(
      [...(doc[keysAt + 1]?.matchAll(/(V\d{2}\.\d{2}): (.*?)(?= · V\d{2}\.\d{2}:|$)/g) ?? [])].map(
        (m) => [m[1], m[2]],
      ),
    );
    const practices =
      practiceStart < 0
        ? []
        : doc.slice(practiceStart + 1, keysAt).map((line) => {
            const m = /^(V\d{2}\.\d{2})  (.+)$/.exec(line);
            assert(m, raw[0] + ' practice ' + line);
            return { id: m[1], text: m[2], answer: keys.get(m[1]) };
          });
    assert(practices.every((p) => p.answer) && words.length === practices.length, raw[0] + ' keys');
    const grammarAt = doc.findIndex((line) => /^Грамматическая вставка G/.test(line));
    let exercise;
    if (grammarAt >= 0) {
      const promptAt = doc.findIndex(
        (line, i) => i > grammarAt && line.startsWith('Выберите форму по правилу: '),
      );
      exercise = {
        id: doc[grammarAt].split(' ').at(-1),
        title: doc[grammarAt + 1],
        explanation: doc[grammarAt + 2],
        context: doc.slice(grammarAt + 3, promptAt).join(' '),
        prompt: doc[promptAt].replace(/^Выберите форму по правилу: /, ''),
        options: doc[promptAt + 1].replace(/^Варианты: /, '').split(' • '),
        completed: doc[promptAt + 2].replace(/^Ключ редактора: /, ''),
      };
      assert(exercise.prompt.includes('____') && exercise.options.length >= 2, raw[0] + ' grammar');
      exercise.answer = exercise.options.find(
        (option) => exercise.prompt.replace('____', option) === exercise.completed,
      );
      assert(exercise.answer, raw[0] + ' grammar answer');
    }
    const contactAt = memory.indexOf('Телефон или короткая записка');
    assert(contactAt >= 0, raw[0]);
    const contact = /^Собеседник: (.+?)\. Знает/.exec(memory[contactAt + 1])?.[1];
    assert(contact, memory[contactAt + 1]);
    const passport = scene.find((line) => line.startsWith('Грамматика:'));
    const listeningKey = /^Ключ: ([АБВ])\./.exec(scene[listening + 2]);
    assert(listeningKey, raw[0] + ': listening');
    const replacement = memory.find((line) =>
      line.startsWith('В состоянии IV вместо обычного документа используется: '),
    );
    if (replacement && conditional) {
      const match =
        /^В состоянии IV вместо обычного документа используется: (.+)\. Первый вопрос: (.+) Остальные учебные задания/.exec(
          replacement,
        );
      assert(match, raw[0] + ' IV document');
    }
    return {
      number: Number(header[1]),
      alternate: !!header[2],
      conditional,
      title: header[3].replace(/  ·  IV$/, ''),
      stage: scene
        .slice(0, castStart)
        .filter(
          (line) =>
            line !== 'Из предыдущего действия' && !line.startsWith('Показывать только после'),
        ),
      dialogue,
      decisions,
      convergence: scene.slice(castStart, listening).filter((line) => !/^.+? {3}.+$/.test(line)),
      listening: { question: scene[listening + 1], answer: listeningKey[1] },
      document: {
        title: doc[1],
        text: replacement
          ? /^В состоянии IV вместо обычного документа используется: (.+)\. Первый вопрос:/
              .exec(replacement)[1]
              .replace(/\.$/, '')
          : doc.slice(2, documentEnd).join('\n'),
        task: doc[documentEnd + 1],
        key: doc[documentEnd + 2],
      },
      topic:
        doc.find((line) => line.startsWith('Новая тема   '))?.slice(13) ??
        'Повторение изученных тем',
      words,
      practices,
      exercise,
      passport,
      memory,
      contact,
      opening: replacement
        ? /\. Первый вопрос: (.+) Остальные учебные задания/.exec(replacement)[1]
        : memory[contactAt + 2],
      reply: memory[contactAt + 4],
      grammarRecall: memory.flatMap((line, i) =>
        /^Возвращение к форме G/.test(line)
          ? [
              {
                id: line.split(' ').at(-1),
                prompt: memory[i + 1].replace(/^Восстановите по памяти: /, ''),
                completed: memory[i + 2].replace(/^Ключ редактора: /, ''),
                explanation: memory[i + 3].replace(/^Подсказка при ошибке: /, ''),
              },
            ]
          : [],
      ),
      timing: memory.find((line) => line.startsWith('Расчёт маршрута:')),
    };
  });
  const result = {
    level,
    title: lines[1],
    introduction: lines[6],
    cast: lines.slice(
      lines.indexOf('Персонажи и границы знания') + 1,
      lines.indexOf('Хронология для редактора'),
    ),
    grammar,
    blocks,
    epilogues: lines.slice(end + 1, grammarStart),
    matrix: lines.slice(
      lines.lastIndexOf('Журнал повторения') - 2,
      lines.lastIndexOf('Журнал повторения'),
    ),
  };
  writeFileSync(`.local/german-courses/${level}.json`, JSON.stringify(result, null, 2));
  console.log(
    JSON.stringify({
      level,
      blocks: blocks.length,
      grammar: grammar.length,
      steps: grammar.reduce((n, g) => n + g.steps.length, 0),
      words: new Set(blocks.flatMap((b) => b.words.map((w) => w.id))).size,
      contacts: [...new Set(blocks.map((b) => b.contact))],
      speakers: [...new Set(blocks.flatMap((b) => b.dialogue.map((d) => d.speaker)))],
      alternatives: blocks.filter((b) => b.alternate).map((b) => b.number),
      matrix: result.matrix,
    }),
  );
}
