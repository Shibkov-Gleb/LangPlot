import fs from 'node:fs';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
const read = (path) => JSON.parse(fs.readFileSync(path, 'utf8'));
const write = (path, value) => fs.writeFileSync(path, JSON.stringify(value, null, 2) + '\n');
const catalog = read('content/courses/catalog.json').filter((c) => c.language !== 'es');
const art = {
  cargo: 'assets/spanish/cargo.webp',
  seville: 'assets/spanish/seville.webp',
  reflections: 'assets/spanish/reflections.webp',
  treasury: 'assets/spanish/treasury.webp',
  airport: 'assets/new-courses/airport.webp',
};
const known = {
  Никита: 'nikita',
  Инес: 'ines',
  Денис: 'denis',
  Пилар: 'pilar',
  Бруно: 'bruno',
  Видаль: 'vidal',
  Лусия: 'lucia',
  Матео: 'mateo',
  Палома: 'paloma',
  Эстебан: 'esteban',
};
const pad = (n) => String(n).padStart(3, '0');
const clean = (text) =>
  text
    .replace(/Переход к уроку \d+[^.;]*[.;]?/g, '')
    .replace(/нет броска вероятности или скрытого спасения\./g, 'Результат известен заранее.')
    .replace(
      /новых реплик Никиты не генерировать\./g,
      'Никита не может ответить на новое сообщение.',
    )
    .trim();
function grammarQuiz(g) {
  const m = /^Повтор без подсказки: (.+) Ключ: (.+)\.$/.exec(g.recall);
  assert(m, g.id);
  const answer = m[2];
  const raw = m[1].replace(/\.$/, '');
  const at = raw.lastIndexOf(': ');
  let options = (at < 0 ? raw : raw.slice(at + 2))
    .split(' / ')
    .map((x) => x.replace(/\.$/, '').trim());
  if (!options.includes(answer)) {
    const i = raw.indexOf(answer);
    assert(i >= 0, g.id + ' ' + raw + ' ' + answer);
    options = [answer, ...options.filter((o) => o !== answer).slice(-2)];
  }
  return {
    prompt: at < 0 ? 'Выберите подходящую форму.' : raw.slice(0, at),
    options,
    answer,
    feedback: g.explanation,
  };
}
function episodeQuiz(b, g) {
  const raw = b.grammar.task.replace(/\.$/, '');
  const at = raw.lastIndexOf(': ');
  if (raw.includes(' / ')) {
    const options = (at >= 0 ? raw.slice(at + 2) : raw).split(' / ').map((x) => x.trim());
    const answer = options.find(
      (x) =>
        b.grammar.help === x ||
        b.grammar.help.startsWith(x + '.') ||
        b.grammar.help.startsWith(x + ' —') ||
        b.grammar.help.startsWith(x + ':'),
    );
    if (answer && options.every((o) => o.length <= 300))
      return {
        prompt: at >= 0 ? raw.slice(0, at) : 'Выберите подходящую форму.',
        options,
        answer,
        feedback: b.grammar.help,
      };
  }
  if (b.number === 1 && g.id === 'G31')
    return {
      prompt: 'Hola. Произносится ли буква h?',
      options: ['Не произносится', 'Произносится как русское «х»'],
      answer: 'Не произносится',
      feedback: b.grammar.help,
    };
  return grammarQuiz(g);
}
for (const level of ['A1', 'A2', 'B1']) {
  const d = read(`.local/spanish-courses/${level}.json`),
    prefix = 'es.' + level.toLowerCase(),
    last = Math.max(...d.blocks.map((b) => b.number));
  const idFor = (k) => prefix + '.' + k.toLowerCase(),
    flag = (n) => prefix + '.choice-' + n;
  const words = new Map(d.blocks.flatMap((b) => b.words).map((w) => [w.id, w]));
  const vocabularyTopics = new Map(
    d.blocks.filter((b) => b.topic).flatMap((b) => b.words.map((w) => [w.id, b.topic])),
  );
  const wordByTitle = new Map(
    [...words.values()].map((w) => [w.title.toLowerCase().replace(/[.!?]$/, ''), w]),
  );
  const rules = new Map(d.grammar.map((g) => [g.id, g]));
  const routes = d.blocks.filter((b) => b.suffix === 'Б').map((b) => b.number),
    fork = Math.min(...routes) - 1;
  const speech = {},
    lines = [],
    study = {},
    chapters = [],
    discoveries = [],
    people = new Map(),
    bank = [];
  const supportFile = `content/courses/es-${level.toLowerCase()}-language-support.json`;
  const previousSupport = fs.existsSync(supportFile) ? read(supportFile) : { lines: [] };
  const priorTranslations = new Map(
    previousSupport.lines.map((l) => [l.packageId + '\0' + l.sceneId, l]),
  );
  const wordPractice = (w) => {
    const peers = [...words.values()].filter(
      (x) => x.id !== w.id && x.id.slice(0, 3) === w.id.slice(0, 3),
    );
    const others = [...peers, ...words.values()].filter(
      (x) => x.id !== w.id && x.title !== w.title && x.meaning !== w.meaning,
    );
    return w.mode === 'R'
      ? {
          prompt: w.title,
          answer: w.meaning,
          options: [w.meaning, ...new Set(others.map((x) => x.meaning))].slice(0, 3),
          caption: 'Выберите значение выражения.',
        }
      : {
          prompt: 'Восстановите слово или фразу: «' + w.meaning + '»\n____',
          answer: w.title,
          options: [w.title, ...new Set(others.map((x) => x.title))].slice(0, 3),
          caption: 'Лексика · ответьте по русскому смыслу.',
        };
  };
  for (const w of words.values()) {
    const p = wordPractice(w);
    bank.push({
      skill: idFor(w.id),
      prompt: p.prompt,
      answer: p.answer,
      wrong: p.options.filter((o) => o !== p.answer).slice(0, 2),
      feedback: w.title + ' — ' + w.meaning + '. Повторите слово или выражение вслух.',
      caption: 'Учебный журнал · ' + p.caption,
    });
  }
  for (const g of d.grammar) {
    const p = grammarQuiz(g);
    bank.push({
      skill: idFor(g.id),
      prompt: p.prompt,
      answer: p.answer,
      wrong: [...p.options.filter((o) => o !== p.answer), '—', '…'].slice(0, 2),
      feedback: g.explanation,
      caption: 'Учебный журнал · восстановите форму.',
    });
  }
  for (const b of d.blocks.filter((b) => b.suffix !== 'С')) {
    const slug = 'es-' + level.toLowerCase() + '-' + pad(b.number) + (b.suffix ? 'b' : ''),
      packageId = 'langplot.es.' + level.toLowerCase() + '.' + slug;
    const scenes = new Map(),
      resources = new Map(),
      chars = new Map(),
      notes = new Map();
    const image =
      level === 'A1'
        ? b.number < 4
          ? 'airport'
          : b.number < 106
            ? 'seville'
            : 'cargo'
        : level === 'A2'
          ? 'reflections'
          : 'treasury';
    resources.set(image, { id: image, path: art[image], mediaType: 'image' });
    function character(name) {
      const id =
        known[name] ?? 'person-' + createHash('sha256').update(name).digest('hex').slice(0, 9);
      if (!chars.has(id)) chars.set(id, { id, name, knownFacts: [] });
      people.set(id, name);
      return id;
    }
    function scene(id, layout, text, target, extra = {}) {
      assert(!scenes.has(id), slug + id);
      const out = {
        id,
        layout,
        phase:
          layout === 'arrival'
            ? 'arrival'
            : layout === 'task'
              ? 'practice'
              : layout === 'phone'
                ? 'phone'
                : layout === 'end'
                  ? 'end'
                  : 'dialogue',
        text,
        resourceId: image,
        marks: [],
        choices: target ? [{ id: 'next-' + id, label: 'Далее', target, setFlags: {} }] : [],
        ...extra,
      };
      scenes.set(id, out);
      return out;
    }
    function branch(id, key, yes, no) {
      return scene(id, 'branch', 'Продолжить', null, {
        choices: [yes, no].map((target, i) => ({
          id: id + '-' + i,
          label: 'Продолжить',
          target,
          setFlags: {},
          condition: { flag: key, equals: i === 0 },
        })),
      });
    }
    function marks(text) {
      return [...notes.values()].flatMap((n) => {
        const terms =
          n.kind === 'grammar'
            ? [n.example]
            : [n.title, n.title.replace(/^(?:el|la|los|las|un|una) /i, '')];
        const forms = terms.flatMap((term) => (term ? [term, ...term.split(/\s*\/\s*/)] : []));
        for (const token of forms) {
          if (token.length < 2) continue;
          const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const match = new RegExp(
            '(?<![\\p{L}\\p{N}])' + escaped + '(?![\\p{L}\\p{N}])',
            'iu',
          ).exec(text);
          if (match) return [{ text: match[0], note: n.key }];
        }
        return [];
      });
    }
    function line(id, name, text, target, caption, translation) {
      const hash = createHash('sha256')
          .update(level + '\0' + text)
          .digest('hex')
          .slice(0, 24),
        voiceId = 'voice-' + hash;
      speech[hash] = text;
      resources.set(voiceId, {
        id: voiceId,
        path: `assets/voices/es-${level.toLowerCase()}/${hash}.mp3`,
        mediaType: 'audio',
      });
      const row = scene(id, 'line', text, target, {
        ...(name ? { speakerId: character(name) } : {}),
        voiceId,
        marks: marks(text),
        ...(caption ? { caption } : {}),
      });
      const old = priorTranslations.get(packageId + '\0' + id);
      lines.push({
        packageId,
        sceneId: id,
        source: text,
        translation: translation ?? (old?.source === text ? old.translation : ''),
      });
      return row;
    }
    function task(id, p, skill, target) {
      assert(p.options.includes(p.answer), slug + id);
      const options = [...new Set(p.options)];
      const shift = b.number % options.length;
      const ordered = options.slice(shift).concat(options.slice(0, shift));
      const prompt = p.prompt.replace(/_{3,}/g, '____');
      scene(id, 'task', prompt, null, {
        marks:
          notes.get(skill)?.kind === 'grammar' ? [{ text: prompt.slice(0, 180), note: skill }] : [],
        caption: p.caption ?? 'Выберите подходящую форму.',
        objectiveIds: [skill],
        exercise: {
          skill,
          correct: id + '-correct',
          feedback:
            p.feedback?.slice(0, 550) ?? 'Верная модель: ' + p.answer + '. Попробуйте ещё раз.',
          review: false,
        },
        choices: ordered.map((label, i) => ({
          id: label === p.answer ? id + '-correct' : id + '-wrong-' + i,
          label,
          target: label === p.answer ? target : id,
          setFlags: {},
        })),
      });
    }
    const variants = [b, ...d.blocks.filter((x) => x.number === b.number && x.suffix === 'С')];
    const contacts = [];
    for (const path of variants) {
      const tag = path.suffix === 'С' ? 'death.' : '';
      const g = rules.get(path.grammar.id);
      assert(g);
      const grammarNote = {
        key: idFor(g.id),
        kind: 'grammar',
        title: g.title,
        meaning: g.explanation,
        example: g.models[0],
      };
      notes.set(grammarNote.key, grammarNote);
      let selected = path.words;
      if (!selected.length) {
        const keys =
          path.recall
            ?.split('Ключи: ')[1]
            ?.split(';')
            .map((x) => x.trim().replace(/[.!?]+$/, '')) ?? [];
        selected = keys.flatMap((t) =>
          wordByTitle.has(t.toLowerCase()) ? [wordByTitle.get(t.toLowerCase())] : [],
        );
        if (!selected.length) {
          const prev = d.blocks
            .filter(
              (x) =>
                x.number < path.number &&
                x.words.length &&
                x.suffix !== 'С' &&
                (!x.suffix || x.suffix === path.suffix),
            )
            .at(-1);
          selected = prev?.words.slice(0, 4) ?? [];
        }
      }
      for (const w of selected)
        notes.set(idFor(w.id), {
          key: idFor(w.id),
          kind: 'word',
          title: w.title,
          meaning: w.meaning,
          example: undefined,
        });
      const afterDialogue = path.artifact
        ? tag + 'artifact'
        : selected.length
          ? tag + 'word-0'
          : tag + 'grammar';
      const stage =
        level === 'B1' && path.number === 177 && !path.suffix
          ? 'У двери главного зала Никита сверяет три результата подготовки. Безопасный план лишит команду доступа к главной казне. Закрытие без разрыва соединения убьёт связанного хранителя. До подтверждения можно вернуться к проверкам.'
          : level === 'B1' && path.number === 178 && !path.suffix
            ? 'Инес подтверждает готовность снаружи. Остальные ждут у проверенной верхней галереи. Разрыв контура начинается снаружи. Никита получает оговорённый сигнал и только затем закрывает источник. Опора зала рушится в недоступную шахту. Команда выводит его по проверенному маршруту.'
            : path.stage;
      const memory = /А — «(.+?)»; Б — «(.+?)»/.exec(path.memory ?? '');
      scene(tag + 'arrival', 'arrival', stage, memory ? tag + 'memory-known' : tag + 'line-1');
      if (memory) {
        branch(
          tag + 'memory-known',
          'known.' + flag(path.number - 1),
          tag + 'memory-choice',
          tag + 'memory-neutral',
        );
        branch(tag + 'memory-choice', flag(path.number - 1), tag + 'memory-a', tag + 'memory-b');
        for (const [i, letter] of ['a', 'b'].entries())
          scene(
            tag + 'memory-' + letter,
            'reading',
            'В прошлой встрече вы выбрали: «' + memory[i + 1] + '».',
            tag + 'line-1',
            { caption: 'Личный журнал · прежнее решение' },
          );
        scene(
          tag + 'memory-neutral',
          'reading',
          'В журнале пока нет личной записи предыдущей встречи.',
          tag + 'line-1',
        );
      }
      if (level === 'A1' && path.number === 1) {
        line('line-1', path.dialogue[0].speaker, path.dialogue[0].text, 'first-action');
        scene('first-action', 'choice', 'Представьтесь. Обе реплики подходят.', null, {
          phase: 'ticket',
          choices: path.decisions.map((x, i) => ({
            id: 'first-action-' + i,
            label: x.text + ' — ' + x.intent,
            target: 'greeting-' + i,
            setFlags: { 'es.a1.first-full': i === 0, [flag(1)]: i === 0 },
          })),
        });
        for (const [i, x] of path.decisions.entries())
          line('greeting-' + i, x.speakerReply, x.reply, 'line-4', x.consequence);
        line('line-4', 'Никита', 'Gracias.', afterDialogue);
      } else
        for (const [i, turn] of path.dialogue.entries()) {
          const target = i === path.dialogue.length - 1 ? afterDialogue : tag + 'line-' + (i + 2),
            id = tag + 'line-' + (i + 1);
          if (turn.speaker === 'Исполнитель снаружи') {
            branch(id, 'es.b1.operator-paloma', id + '-paloma', id + '-ines');
            line(id + '-paloma', 'Палома', turn.text, target, 'Подготовленный внешний исполнитель');
            line(id + '-ines', 'Инес', turn.text, target, 'Подготовленный внешний исполнитель');
          } else line(id, turn.speaker, turn.text, target);
        }
      if (path.artifact)
        line(
          tag + 'artifact',
          undefined,
          path.artifact,
          selected.length ? tag + 'word-0' : tag + 'grammar',
          'Предмет или запись · прочитайте источник',
        );
      for (const [i, w] of selected.entries()) {
        const p = wordPractice(w),
          next = i === selected.length - 1 ? tag + 'grammar' : tag + 'word-' + (i + 1);
        line(
          tag + 'word-' + i,
          undefined,
          w.title,
          tag + 'word-task-' + i,
          'Карточка слова · нажмите, чтобы открыть значение',
          w.meaning,
        );
        task(
          tag + 'word-task-' + i,
          {
            ...p,
            feedback: w.title + ' — ' + w.meaning + '. Снова произнесите правильный вариант.',
          },
          idFor(w.id),
          next,
        );
      }
      const q = episodeQuiz(path, g);
      task(tag + 'grammar', q, idFor(g.id), tag + 'model-0');
      const models = path.grammar.models.length ? path.grammar.models : g.models;
      for (const [i, text] of models.entries())
        line(
          tag + 'model-' + i,
          undefined,
          text,
          i === models.length - 1 ? tag + 'meaning' : tag + 'model-' + (i + 1),
          'Пример грамматической конструкции',
        );
      scene(
        tag + 'meaning',
        'reading',
        path.question + '\n\nНайдите ответ в репликах или записи. Затем откройте проверку.',
        tag + 'meaning-check',
        { caption: 'Понимание сцены · ответьте своими словами' },
      );
      scene(tag + 'meaning-check', 'reading', path.answer, tag + 'decision', {
        caption: 'Проверьте свой ответ',
      });
      const values = (i) => {
        const out = { [flag(path.number)]: i === 0 };
        if (level === 'B1') {
          if ([167, 173].includes(path.number) && i === 0) out['es.b1.method'] = true;
          if (path.number === 168 && i === 0)
            Object.assign(out, { 'es.b1.operator': true, 'es.b1.operator-paloma': false });
          if (path.number === 174 && i === 0)
            Object.assign(out, { 'es.b1.operator': true, 'es.b1.operator-paloma': true });
          if (path.number === 169 && i === 0)
            Object.assign(out, { 'es.b1.evacuation': true, 'es.b1.service-exit': false });
          if (path.number === 175 && i === 0)
            Object.assign(out, { 'es.b1.evacuation': true, 'es.b1.service-exit': true });
          if (path.number === 177 && i === 0)
            Object.assign(out, {
              'es.b1.death-confirmed': path.suffix === 'С',
              'es.b1.safe-confirmed': path.suffix !== 'С',
            });
          if (path.number === 178 && path.suffix === 'С') out['es.b1.dead'] = true;
        }
        return out;
      };
      const firstLesson = level === 'A1' && path.number === 1;
      if (firstLesson)
        scene(
          'decision',
          'reading',
          'Вы представились. Имя на конверте подтверждает, что он предназначен Никите. Где сейчас Денис, пока неизвестно.',
          'production',
        );
      else
        scene(tag + 'decision', 'choice', 'Как вы поступите?', null, {
          phase: 'ticket',
          choices: path.decisions.map((x, i) => ({
            id: tag + 'decision-' + i,
            label: x.text,
            target:
              level === 'B1' && path.number === 177 && i === 1
                ? 'preparation-menu'
                : tag + 'answer-' + i,
            setFlags: values(i),
            journalEntry: clean(x.consequence),
          })),
        });
      for (const [i, x] of (firstLesson ? [] : path.decisions).entries()) {
        if (level === 'B1' && path.number === 177 && i === 1) continue;
        if (x.reply) line(tag + 'answer-' + i, x.speakerReply, x.reply, tag + 'consequence-' + i);
        else scene(tag + 'answer-' + i, 'reading', x.intent, tag + 'consequence-' + i);
        scene(
          tag + 'consequence-' + i,
          'reading',
          clean(x.consequence) || 'Ваше действие сохранено.',
          tag + 'production',
        );
      }
      if (path.number === fork) {
        scene(
          tag + 'production',
          'choice',
          'Выберите способ продолжить проверку. Оба пути дают обязательные сведения.',
          null,
          {
            caption: 'Маршрут следующей главы',
            choices: [
              {
                id: 'route-main',
                label:
                  level === 'A1'
                    ? 'Por la ciudad'
                    : level === 'A2'
                      ? 'Revisar el archivo'
                      : 'Comprobar la galería',
                target: 'gate',
                setFlags: { 'story.route-f': false },
                journalEntry: 'Выбран основной маршрут.',
              },
              {
                id: 'route-alternate',
                label:
                  level === 'A1'
                    ? 'Por el puerto'
                    : level === 'A2'
                      ? 'Comprobar la entrega'
                      : 'Por el camino de abajo',
                target: 'gate',
                setFlags: { 'story.route-f': true },
                journalEntry: 'Выбран альтернативный маршрут.',
              },
            ],
          },
        );
      } else
        scene(
          tag + 'production',
          'reading',
          level === 'A1' && path.number <= 6
            ? 'Поздоровайтесь, назовите себя и поблагодарите собеседника. Затем ответьте в короткой беседе.'
            : 'Подготовьте короткий ответ: что вы узнали из сцены и документа, откуда это известно и что ещё хотите уточнить. Используйте подходящие слова и грамматическую модель этой главы.',
          'gate',
          { caption: 'Свой ответ · подготовьте короткое сообщение' },
        );
      const npc =
        path.dialogue
          .filter(
            (x) =>
              !['Никита', 'Никита сейчас', 'Исполнитель снаружи'].includes(x.speaker) &&
              !x.speaker.startsWith('Запись') &&
              !x.speaker.startsWith('Архив') &&
              !x.speaker.startsWith('Голос'),
          )
          .at(-1)?.speaker ?? 'Личный учебный журнал';
      contacts.push({
        contact: character(npc),
        role:
          level === 'B1' && path.number >= 179 && path.suffix === 'С'
            ? 'Разговор живых свидетелей'
            : 'Короткая беседа после сцены',
        context:
          'Текущая сцена: ' +
          path.title +
          '. Запись: ' +
          (path.artifact ?? '').slice(0, 500) +
          '. Подтверждённый ответ: ' +
          path.answer +
          '. Вы знаете только увиденные текущие источники; не изобретайте будущие события или ответы отсутствующих. Учебные карточки не являются новыми уликами.',
        openings: [
          level === 'A1' && path.number <= 6
            ? 'Hola, Nikita.'
            : level === 'A1'
              ? '¿Qué dice la nota?'
              : level === 'A2'
                ? '¿Qué sabemos ahora?'
                : '¿Qué está confirmado y qué falta comprobar?',
          level === 'A1' && path.number <= 6
            ? 'Hola, Nikita.'
            : level === 'A1'
              ? '¿Qué dice la nota?'
              : level === 'A2'
                ? '¿Qué sabemos ahora?'
                : '¿Qué está confirmado y qué falta comprobar?',
        ],
        reply:
          level === 'A1'
            ? 'Gracias. ¿Otra pregunta?'
            : level === 'A2'
              ? 'Gracias. Comparemos los datos de la escena.'
              : 'De acuerdo. Revisemos lo que está confirmado.',
      });
    }
    // Explicit preparation and consent; a language mistake can never select a
    // fatal outcome. Missing checks return to their own repair action.
    if (level === 'B1' && b.number >= 170) {
      const destination = b.number === 177 ? 'final-menu' : 'arrival';
      const addPreparation = () => {
        scene(
          'preparation-menu',
          'choice',
          'Подготовка перед необратимым действием. Завершённые проверки сохраняются.',
          null,
          {
            choices: [
              ['method', 'Проверить независимую копию и конструкцию (урок 173)'],
              ['operator', 'Подготовить внешнего исполнителя (урок 174)'],
              ['exit', 'Проверить путь эвакуации (урок 175)'],
            ]
              .map(([id, label]) => ({
                id: 'prepare-' + id,
                label,
                target: 'prepare-' + id,
                setFlags: {},
              }))
              .concat({
                id: 'return-checks',
                label: 'Вернуться к сверке готовности',
                target: 'status-method',
                setFlags: {},
              }),
          },
        );
        scene(
          'prepare-method',
          'reading',
          'Независимая копия и сечение конструкции подтверждают: соединение можно разорвать до закрытия. После закрытия оборудование будет утрачено.',
          'preparation-menu',
        );
        scenes.get('prepare-method').choices[0].setFlags = { 'es.b1.method': true };
        scene(
          'prepare-operator',
          'choice',
          'Назначьте и подготовьте внешнего исполнителя. Второй человек остаётся с группой.',
          null,
          {
            choices: [
              {
                id: 'prepare-ines',
                label: 'Inés',
                target: 'prepared-operator',
                setFlags: { 'es.b1.operator': true, 'es.b1.operator-paloma': false },
              },
              {
                id: 'prepare-paloma',
                label: 'Paloma',
                target: 'prepared-operator',
                setFlags: { 'es.b1.operator': true, 'es.b1.operator-paloma': true },
              },
            ],
          },
        );
        scene(
          'prepared-operator',
          'reading',
          'Исполнитель снаружи знает порядок и сигнал. Назначение подтверждено.',
          'preparation-menu',
        );
        scene('prepare-exit', 'choice', 'Проверьте маршрут вместе с местом встречи.', null, {
          choices: [
            {
              id: 'prepare-gallery',
              label: 'Верхняя галерея',
              target: 'prepared-exit',
              setFlags: { 'es.b1.evacuation': true, 'es.b1.service-exit': false },
            },
            {
              id: 'prepare-service',
              label: 'Сервисный обход',
              target: 'prepared-exit',
              setFlags: { 'es.b1.evacuation': true, 'es.b1.service-exit': true },
            },
          ],
        });
        scene(
          'prepared-exit',
          'reading',
          'Выход и место встречи пройдены и подтверждены группой.',
          'preparation-menu',
        );
        branch('status-method', 'es.b1.method', 'status-method-yes', 'status-method-no');
        scene('status-method-yes', 'reading', 'Способ разрыва: доказан.', 'status-operator');
        scene(
          'status-method-no',
          'reading',
          'Способ разрыва: ещё не доказан. Можно выполнить проверку по материалам урока 173.',
          'status-operator',
        );
        branch('status-operator', 'es.b1.operator', 'status-who', 'status-operator-no');
        branch('status-who', 'es.b1.operator-paloma', 'status-paloma', 'status-ines');
        scene('status-paloma', 'reading', 'Снаружи: подготовленная Палома.', 'status-evacuation');
        scene('status-ines', 'reading', 'Снаружи: подготовленная Инес.', 'status-evacuation');
        scene(
          'status-operator-no',
          'reading',
          'Снаружи: пока никто не назначен. Подготовку можно завершить по материалам урока 174.',
          'status-evacuation',
        );
        branch('status-evacuation', 'es.b1.evacuation', 'status-which-exit', 'status-exit-no');
        branch('status-which-exit', 'es.b1.service-exit', 'status-service', 'status-gallery');
        scene('status-service', 'reading', 'Эвакуация: проверенный сервисный обход.', destination);
        scene('status-gallery', 'reading', 'Эвакуация: проверенная верхняя галерея.', destination);
        scene(
          'status-exit-no',
          'reading',
          'Эвакуация: ещё не подготовлена. Можно проверить выход по материалам урока 175.',
          destination,
        );
      };
      if (b.number === 177) {
        addPreparation();
        scene(
          'final-menu',
          'choice',
          'Выбор у порога. Безопасный путь требует трёх подтверждений. Смертельный вариант сначала можно только просмотреть.',
          null,
          {
            choices: [
              {
                id: 'choose-safe',
                label: 'Quiero romper la conexión antes de cerrar.',
                target: 'safe-method',
                setFlags: {},
              },
              {
                id: 'preview-sacrifice',
                label: 'Quiero cerrar sin romper la conexión.',
                target: 'death.arrival',
                setFlags: {},
              },
              {
                id: 'choose-preparation',
                label: 'Volvemos a la preparación.',
                target: 'preparation-menu',
                setFlags: {},
              },
            ],
          },
        );
        branch('safe-method', 'es.b1.method', 'safe-operator', 'missing-method');
        branch('safe-operator', 'es.b1.operator', 'safe-exit', 'missing-operator');
        branch('safe-exit', 'es.b1.evacuation', 'arrival', 'missing-exit');
        for (const [id, text] of [
          ['method', 'Способ ещё не доказан.'],
          ['operator', 'Снаружи нет подготовленного исполнителя.'],
          ['exit', 'Путь эвакуации не проверен.'],
        ])
          scene(
            'missing-' + id,
            'reading',
            text + ' Возвращаемся к подготовке; гибель не выбирается автоматически.',
            'preparation-menu',
          );
      } else if (b.number === 170 || b.number === 172 || b.number === 176) {
        addPreparation();
        // These reports may inspect readiness without performing an irreversible action.
        scene(
          'report-preparation',
          'choice',
          'Проверить подготовку или продолжить текущий разговор?',
          null,
          {
            choices: [
              {
                id: 'read-report',
                label: 'Продолжить текущую сцену',
                target: 'arrival',
                setFlags: {},
              },
              {
                id: 'repair-report',
                label: 'Перейти к проверкам',
                target: 'preparation-menu',
                setFlags: {},
              },
            ],
          },
        );
        for (const id of ['status-service', 'status-gallery', 'status-exit-no'])
          scenes.get(id).choices[0].target = 'report-preparation';
      }
    }
    if (level === 'A1' && b.number === 152) {
      branch('last-handover', flag(151), 'handover-official', 'handover-private');
      line(
        'handover-official',
        'Пилар',
        'Aquí está la lista.',
        'cable-check',
        'Подтверждение приёма официальной описи',
      );
      line(
        'handover-private',
        'Пилар',
        'Aquí está el dinero.',
        'cable-check',
        'Квитанция компании Видаля; копия описи сохранена',
      );
      branch('cable-check', flag(4), 'return-cable', 'arrival');
      line(
        'return-cable',
        'Никита',
        'Gracias.',
        'arrival',
        'Никита возвращает водителю тот самый зарядный кабель.',
      );
    }
    if (level === 'A2' && b.number === 160) {
      branch('report-check', flag(158), 'report-public', 'report-parties');
      line('report-public', 'Инес', 'El resumen público ya está corregido.', 'arrival');
      line('report-parties', 'Инес', 'Las partes han recibido la corrección.', 'arrival');
    }
    scene('gate', 'gate', 'Пауза перед разговором.', 'phone');
    scene('phone', 'phone', 'Новое сообщение', null, {
      choices: [{ id: 'finish', label: 'Завершить урок', target: 'end', setFlags: {} }],
    });
    scene(
      'end',
      'end',
      b.number === last
        ? 'История завершена. Материалы, решения и переписка сохранены. Повторение можно продолжить в учебном журнале.'
        : 'Урок завершён. Теория и словарь остаются доступны на странице курса.',
      null,
      { terminal: true },
    );
    let entry = 'arrival';
    if (variants.length > 1) {
      let safeArrival = b.number === 177 ? 'status-method' : 'arrival';
      if (b.number === 178) {
        safeArrival = 'executor-entry';
        branch(safeArrival, 'es.b1.operator-paloma', 'paloma-entry', 'ines-entry');
        branch('ines-entry', 'es.b1.service-exit', 'arrival-ines-service', 'arrival');
        branch(
          'paloma-entry',
          'es.b1.service-exit',
          'arrival-paloma-service',
          'arrival-paloma-gallery',
        );
        const base = scenes.get('arrival').text;
        scene(
          'arrival-ines-service',
          'arrival',
          base.replace('верхней галереи', 'сервисного обхода'),
          'line-1',
        );
        scene(
          'arrival-paloma-service',
          'arrival',
          base.replace('Инес', 'Палома').replace('верхней галереи', 'сервисного обхода'),
          'line-1',
        );
        scene('arrival-paloma-gallery', 'arrival', base.replace('Инес', 'Палома'), 'line-1');
      }
      branch('entry', 'es.b1.death-confirmed', 'death.arrival', safeArrival);
      entry = 'entry';
    } else if (level === 'A1' && b.number === 152) entry = 'last-handover';
    else if (level === 'A2' && b.number === 160) entry = 'report-check';
    else if (level === 'B1' && [170, 172, 176].includes(b.number)) entry = 'status-method';
    const flags = Array.from({ length: b.number - 1 }, (_, i) => flag(i + 1)).concat(
      'story.route-f',
    );
    const persistent =
      level === 'B1'
        ? [
            'method',
            'operator',
            'operator-paloma',
            'evacuation',
            'service-exit',
            'safe-confirmed',
            'death-confirmed',
            'dead',
          ].map((k) => 'es.b1.' + k)
        : level === 'A1'
          ? ['es.a1.first-full']
          : [];
    const phone = contacts[0];
    const packageData = {
      schemaVersion: 4,
      manifest: {
        id: packageId,
        version: '1.0.0',
        language: 'es',
        level,
        title: b.title,
        status: 'draft',
        description:
          d.title + ' · урок ' + b.number + (b.suffix ? ' · альтернативный маршрут' : ''),
      },
      entrySceneId: entry,
      characters: [...chars.values()],
      resources: [...resources.values()],
      learningObjectives: [...notes.values()].map((n) => ({ id: n.key, description: n.meaning })),
      scenes: [...scenes.values()],
      lesson: {
        notes: [...notes.values()],
        gate: 'gate',
        phone: 'phone',
        decisionFlag: flag(b.number),
        openings: phone.openings,
        contact: phone.contact,
        contactRole: phone.role,
        phoneContext: phone.context,
        reply: phone.reply,
        carryFlags: [...flags, ...persistent],
        exportFlags: ['story.route-f', ...persistent],
        initialFlags: routes.includes(b.number) ? { 'story.route-f': b.suffix === 'Б' } : {},
        settingVariants: [],
        phoneVariants:
          contacts.length > 1
            ? [
                {
                  when: { flag: 'es.b1.death-confirmed', equals: true },
                  contact: contacts[1].contact,
                  role: contacts[1].role,
                  context: contacts[1].context,
                  openings: contacts[1].openings,
                  reply: contacts[1].reply,
                },
              ]
            : [],
        reviewTemplates: [],
        presentation: {
          location:
            level === 'A1' ? 'Севилья · Кадис' : level === 'A2' ? 'Веракрус' : 'Лима · горы',
          time: 'Тайна золотого груза',
          duration: '10–15 минут',
          finishTitle: 'Урок ' + b.number + ' завершён',
        },
      },
    };
    write('content/lessons/' + slug + '.json', packageData);
    study[slug] = {
      grammarKeys: [...notes.values()].filter((n) => n.kind === 'grammar').map((n) => n.key),
      vocabulary: b.topic
        ? [b.topic]
        : [
            ...new Set(
              [...notes.values()]
                .filter((n) => n.kind === 'word')
                .map((n) => vocabularyTopics.get(n.key.split('.').slice(2).join('.').toUpperCase()))
                .filter(Boolean),
            ),
          ],
    };
    const finish = packageData.scenes.find((s) => s.terminal),
      source = { packageId, sceneId: finish.id, text: finish.text };
    chapters.push({
      packageId,
      goal: b.question,
      recap:
        'Завершена глава «' +
        b.title +
        '». Увиденные источники и выбранные действия приведены ниже.',
      sources: [source],
    });
    for (const s of packageData.scenes.filter(
      (s) =>
        s.id === 'arrival' ||
        s.id === 'death.arrival' ||
        s.id.startsWith('consequence-') ||
        s.id.startsWith('death.consequence-'),
    ))
      discoveries.push({
        id: slug + '-' + s.id,
        kind: 'observation',
        text: s.text,
        characters: [],
        sources: [{ packageId, sceneId: s.id, text: s.text }],
      });
  }
  write(supportFile, { schemaVersion: 1, language: 'es', level, lines, vocabulary: [] });
  write(`content/courses/es-${level.toLowerCase()}-review.json`, bank);
  write(`.local/spanish-courses/${level}-speech.json`, speech);
  write(`.local/spanish-courses/${level}-study.json`, study);
  const lessons = (n) => {
    const slug = 'es-' + level.toLowerCase() + '-' + pad(n);
    return {
      number: n,
      slug,
      ...(routes.includes(n)
        ? {
            routes: [
              { route: 'D', slug },
              { route: 'F', slug: slug + 'b' },
            ],
          }
        : {}),
    };
  };
  catalog.push({
    language: 'es',
    level,
    title: d.title,
    sections: d.sections.map((s) => ({
      title: s.title,
      lessons: Array.from({ length: s.end - s.start + 1 }, (_, i) => lessons(s.start + i)),
    })),
  });
  write(`content/courses/es-${level.toLowerCase()}-story.json`, {
    schemaVersion: 1,
    title: d.title,
    introduction: d.intro,
    background: [],
    prologue: [
      {
        id: 'opening',
        eyebrow: 'Español · ' + level,
        title: d.title,
        paragraphs: [d.intro],
        image: '/' + art[level === 'A1' ? 'cargo' : level === 'A2' ? 'reflections' : 'treasury'],
        imageAlt: 'Место действия курса',
        imagePosition: 'center',
      },
    ],
    characters: [...people]
      .filter(
        ([id]) => !id.startsWith('person-') || !['Запись', 'Получатель'].includes(people.get(id)),
      )
      .map(([id, name]) => ({
        id,
        name,
        role: id === 'nikita' ? 'Главный герой' : 'Участник истории',
        description:
          id === 'nikita'
            ? 'Никита Орлов ведёт собственное расследование.'
            : 'Здесь собраны только сведения из уже увиденных сцен.',
        aliases: [name],
        initial: id === 'nikita',
      })),
    chapters,
    discoveries,
  });
  console.log(level, {
    packages: d.blocks.filter((b) => b.suffix !== 'С').length,
    words: words.size,
    lines: lines.length,
    voices: Object.keys(speech).length,
    grammar: d.grammar.length,
  });
}
write('content/courses/catalog.json', catalog);
