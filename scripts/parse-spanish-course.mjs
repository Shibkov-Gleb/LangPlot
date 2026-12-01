import fs from 'node:fs';
import assert from 'node:assert/strict';
for (const level of ['A1', 'A2', 'B1']) {
  const lines = fs
    .readFileSync(`.local/spanish-courses/${level}.txt`, 'utf8')
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .filter(Boolean);
  const positions = lines.flatMap((s, i) => (s.startsWith(level + ' · Глава ') ? [i] : []));
  const appendixAt = lines.lastIndexOf('Карта грамматики');
  const grammar = [];
  for (let i = appendixAt + 1; i < lines.length; i++) {
    const match = /^(G\d{2})  (.+)$/.exec(lines[i]);
    if (!match) continue;
    grammar.push({
      id: match[1],
      title: match[2],
      location: lines[i + 1],
      explanation: lines[i + 2],
      models: lines[i + 3].split(' / '),
      recall: lines[i + 4],
    });
  }
  assert(grammar.length >= 32 && grammar.length <= 40, level + ': ' + grammar.length);
  const blocks = positions.map((at, index) => {
    const header = /^(\d{3})([А-Я]?)  (.+)$/.exec(lines[at - 1]);
    assert(header, lines[at - 1]);
    const body = lines.slice(at + 1, (positions[index + 1] ?? appendixAt + 1) - 1);
    const grammarAt = body.findIndex((s) => s.startsWith('Языковая задача '));
    assert(grammarAt >= 0, header[0]);
    const sceneStart = body.findIndex((s) => /^.+? {3}.+$/.test(s));
    assert(sceneStart > 0, header[0]);
    const dialogue = [];
    let end = sceneStart;
    while (/^.+? {3}.+$/.test(body[end])) {
      const m = /^(.+?) {3}(.+)$/.exec(body[end++]);
      dialogue.push({ speaker: m[1], text: m[2] });
    }
    const words = [];
    for (let i = end; i < grammarAt; i++)
      if (/^V\d{2}\.\d{2}$/.test(body[i]))
        words.push({
          id: body[i],
          title: body[i + 1].replace(/\s*[†+]\s*/g, '').trim(),
          meaning: body[i + 2],
          mode: body[i + 1].includes('+') ? 'R' : 'A',
        });
    const decisions = [];
    for (let i = grammarAt + 1; i < body.length; i++) {
      const m = /^([АБВ])  (.+?) (.+?) \((.+)\)$/.exec(body[i]);
      if (!m) continue;
      const next = new RegExp('^Отклик ' + m[1] + ' (.+?): (.+)$').exec(body[i + 1]);
      if (!next) {
        decisions.push({
          letter: m[1],
          speaker: m[2],
          text: m[3],
          intent: m[4],
          reply: '',
          consequence: body[i + 1].replace(/^Отклик [АБВ] /, ''),
        });
        continue;
      }
      const cut = next[2].search(/[А-Яа-яЁё]/);
      const reply = (cut < 0 ? next[2] : next[2].slice(0, cut)).trim();
      const consequence = cut < 0 ? m[4] : next[2].slice(cut).trim();
      decisions.push({
        letter: m[1],
        speaker: m[2],
        text: m[3],
        intent: m[4],
        speakerReply: next[1],
        reply,
        consequence,
      });
    }
    if (!decisions.length && body.some((s) => s.startsWith('Первое действие А '))) {
      for (const letter of ['А', 'Б']) {
        const at = body.findIndex((s) => s.startsWith('Первое действие ' + letter + ' '));
        const m = new RegExp('^Первое действие ' + letter + ' (.+?) \\((.+)\\)$').exec(body[at]);
        const next = /^(.+?): (.+)$/.exec(body[at + 1]);
        const cut = next[2].search(/[А-Яа-яЁё]/);
        decisions.push({
          letter,
          speaker: 'Никита',
          text: m[1],
          intent: m[2],
          speakerReply: next[1],
          reply: next[2].slice(0, cut < 0 ? undefined : cut).trim(),
          consequence: cut < 0 ? m[2] : next[2].slice(cut),
        });
      }
    }
    const g = /^Языковая задача (G\d{2})  (.+)$/.exec(body[grammarAt]);
    assert(g);
    const taskAt = body.findIndex((s, i) => i > grammarAt && s.startsWith('Задание '));
    const modelsAt = body.findIndex(
      (s, i) => i > grammarAt && i < taskAt && s.startsWith('Модели '),
    );
    assert(taskAt >= 0 && body[taskAt + 1].startsWith('Ключ и помощь '), header[0]);
    const meaningAt = body.findIndex((s) => s.startsWith('Понимание сцены '));
    const artifact = body.find((s) => s.startsWith('Предмет или запись '));
    const topic = /^Слова в действии (V\d{2})  (.+?)\. Сначала/.exec(
      body.find((s) => s.startsWith('Слова в действии ')) ?? '',
    );
    return {
      number: +header[1],
      suffix: header[2],
      title: header[3],
      chapter: +lines[at].match(/Глава (\d+)/)[1],
      meta: lines[at],
      stage: body
        .slice(1, sceneStart)
        .filter(
          (s) =>
            !s.startsWith('Возврат из журнала:') &&
            !s.startsWith('Первое действие') &&
            !/^(Сотрудница:|До объяснений)/.test(s),
        )
        .join('\n'),
      memory: body.find((s) => s.startsWith('Возврат из журнала:')),
      dialogue,
      words,
      decisions,
      artifact: artifact?.slice('Предмет или запись '.length),
      topic: topic?.[2],
      topicId: topic?.[1],
      grammar: {
        id: g[1],
        title: g[2],
        explanation: body
          .slice(grammarAt + 1, modelsAt >= 0 ? modelsAt : taskAt)
          .filter((s) => !s.startsWith('Сначала выполнить'))
          .join(' '),
        models: modelsAt >= 0 ? body[modelsAt].slice(7).split(' / ') : [],
        task: body[taskAt].slice(8),
        help: body[taskAt + 1].slice(14),
      },
      question: body[meaningAt]?.slice(16),
      answer: body[meaningAt + 1]?.replace(/^Ответ /, ''),
      production: body.find((s) => s.startsWith('Практика ')),
      model: body.find((s) => s.startsWith('Допустимая краткая реплика '))?.slice(26),
      conditions: body.filter((s) => s.startsWith('Условие реализации ')).map((s) => s.slice(19)),
      recall: body.find((s) => s.startsWith('Короткий возврат ')),
    };
  });
  const first = positions[0] - 1;
  const sections = lines.slice(0, first).flatMap((s) => {
    const m = /^Глава (\d+)  (.+?)  Уроки (\d+)–(\d+)$/.exec(s);
    return m ? [{ number: +m[1], title: m[2], start: +m[3], end: +m[4] }] : [];
  });
  const castStart = lines.findIndex((s) => /Персонажи/.test(s));
  const result = {
    level,
    title: lines[0],
    intro: lines[5],
    cast: lines.slice(castStart + 1, lines.indexOf('Хронология и обязательные факты')),
    sections,
    grammar,
    blocks,
  };
  fs.writeFileSync(`.local/spanish-courses/${level}.json`, JSON.stringify(result, null, 2) + '\n');
  console.log(
    level,
    JSON.stringify({
      blocks: blocks.length,
      sections: sections.length,
      words: new Set(blocks.flatMap((b) => b.words.map((w) => w.id))).size,
      noDecisions: blocks.filter((b) => !b.decisions.length).length,
      suffixes: [...new Set(blocks.map((b) => b.suffix))],
      speakers: [...new Set(blocks.flatMap((b) => b.dialogue.map((d) => d.speaker)))],
    }),
  );
}
