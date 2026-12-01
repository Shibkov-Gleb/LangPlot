import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';

const json = (path) => JSON.parse(readFileSync(path, 'utf8'));
const write = (path, value) => writeFileSync(path, JSON.stringify(value, null, 2) + '\n');
const catalog = json('content/courses/catalog.json').filter((c) => c.language !== 'de');
const names = {
  Артём: 'artjom',
  Михаил: 'michail',
  Лена: 'lena',
  Мара: 'mara',
  Эмре: 'emre',
  София: 'sofia',
  Эва: 'eva',
  Роберт: 'robert',
  Ян: 'jan',
  Нора: 'nora',
  Конрад: 'conrad',
  'Лена, связь': 'lena-radio',
  'Старший Михаил': 'older-michail',
  Игрок: 'player',
};
const art = {
  airport: 'assets/new-courses/airport.webp',
  city: 'assets/german/lindenfeld.webp',
  school: 'assets/german/school.webp',
  lab: 'assets/german/laboratory.webp',
  portal: 'assets/german/transition.webp',
  cafe: 'assets/first-act/diner.webp',
  home: 'assets/season/family.webp',
  street: 'assets/new-courses/courtyard.webp',
};
const sourceFor = (content, scene) => ({
  packageId: content.manifest.id,
  sceneId: scene.id,
  text: scene.text,
});
const clean = (text) => text.replace(/(?:При|Если) [PRCE]\d.*$/g, '').trim();
const noEditor = (text) =>
  text
    .replace(/\b[CREP]\d{2,3}\b/g, 'проверка')
    .replace(/семейство\s*[IⅤIV]+/g, 'этот исход')
    .replace(/\bФлаг /g, '');
const consequences = {
  75: [
    'Сохранён проект безопасного отключения. Его ещё предстоит проверить.',
    'Команда знает о недостающей подготовке. Проверку отключения ещё можно будет выполнить.',
  ],
  138: [
    'Безопасное отключение проверено. Журнал проверки сохранён.',
    'Независимая проверка подтвердила безопасное отключение.',
  ],
  143: [
    'Доказательства переданы независимой группе.',
    'Независимая группа ещё не получила доказательства. Возможность передать их сохраняется.',
  ],
  144: [null, 'Доказательства действительно переданы независимой группе.'],
  145: ['Равные права и независимая помощь подтверждены письменно.', null],
  146: [
    'Независимые условия сохранены; состояние передачи зафиксировано.',
    'Эва записала фактическое состояние передачи.',
  ],
  149: [
    'Результат остановки записан вместе с состоянием кабины и ответственностью Артёма.',
    'Подтверждённое действие записано: передача при открытой двери или разрешённый запуск при закрытой.',
  ],
  152: [
    'Оба списка сверены с людьми у выхода. Область проверена.',
    'Сверка не завершена. Известный пробел остаётся; его ещё можно исправить.',
  ],
  157: [
    'Подтверждения проверены перед дальнейшим закрытием.',
    'Независимая встречная проверка подтвердила порядок.',
  ],
  158: [
    'Получено подтверждение выхода семьи. Пробел в сверке закрыт.',
    'Область закрыта без нового ответа. Если прежняя сверка была неполной, опасный пробел остался.',
  ],
  165: [
    'Каждое подтверждение прочитано и проверено снаружи.',
    'Лена и Артём дважды сверили каждое подтверждение.',
  ],
  166: [
    'Проверенная последовательность закрытия сохранена.',
    'Непроверенный путь нарушил последовательность. Безопасная стабилизация больше не подтверждена.',
  ],
  169: [
    'Последняя команда отправлена. Итог зависит от проверок и уже принятого порядка.',
    'Последняя команда подтверждена совместно. Прежние поступки остаются в силе.',
  ],
};
for (const level of ['A1', 'A2', 'B1']) {
  const data = json(`.local/german-courses/${level}.json`);
  const prefix = 'de.' + level.toLowerCase();
  const idFor = (key) => prefix + '.' + key.toLowerCase();
  const flag = (n) => prefix + '.choice-' + n;
  const last = Math.max(...data.blocks.map((b) => b.number));
  const routeNumbers = data.blocks.filter((b) => b.alternate).map((b) => b.number);
  const routeStart = Math.min(...routeNumbers);
  const routeEnd = Math.max(...routeNumbers);
  const globalWords = new Map(data.blocks.flatMap((b) => b.words).map((w) => [w.id, w]));
  const globalPractice = new Map(data.blocks.flatMap((b) => b.practices).map((w) => [w.id, w]));
  const steps = new Map(
    data.grammar.flatMap((g) =>
      g.steps.map((s, i) => [g.id + '.' + (i + 1), { ...s, title: g.title }]),
    ),
  );
  const spoken = {},
    translations = [],
    lessonTopics = {},
    grammarExamples = {};
  const supportFile = `content/courses/de-${level.toLowerCase()}-language-support.json`;
  const priorSupport = existsSync(supportFile) ? json(supportFile) : { lines: [], vocabulary: [] };
  const oldTranslations = new Map(
    priorSupport.lines.map((l) => [l.packageId + '\0' + l.sceneId, l]),
  );
  const bank = new Map();
  const chapters = [],
    discoveries = [];
  const atlasPeople = new Map();
  const grammarNotes = (exercise) => ({
    key: idFor(exercise.id),
    kind: 'grammar',
    title: exercise.title,
    meaning: exercise.explanation.slice(0, 600),
    example: exercise.completed,
  });
  function practiceData(p, w) {
    const active = /^(.*?)  \[([^\]]+)\]$/.exec(p.text);
    if (active)
      return {
        prompt: active[1],
        options: active[2].split('; '),
        answer: p.answer,
        caption: 'Вставьте слово: ' + w.meaning + '.',
      };
    const raw = p.text.replace('Какое значение имеет выделенная единица в примере? ', '');
    const wrong = raw.startsWith(p.answer + ' / ')
      ? raw.slice(p.answer.length + 3)
      : raw.endsWith(' / ' + p.answer)
        ? raw.slice(0, -p.answer.length - 3)
        : null;
    assert(wrong, p.id + ': ' + p.text + ' / ' + p.answer);
    const options = raw.startsWith(p.answer + ' / ') ? [p.answer, wrong] : [wrong, p.answer];
    return {
      prompt: w.example.replace(/^[A-Za-zÄÖÜäöüß]+: /, ''),
      options,
      answer: p.answer,
      caption: 'Выберите значение: ' + w.title + '.',
    };
  }
  for (const [key, w] of globalWords) {
    const p = practiceData(globalPractice.get(key), w);
    const wrong = p.options.filter((o) => o !== p.answer);
    bank.set(idFor(key), {
      skill: idFor(key),
      prompt: p.prompt,
      answer: p.answer,
      wrong: [wrong[0] ?? '—', wrong[1] ?? wrong[0] ?? '—'],
      feedback: 'В этом контексте: ' + p.answer + '. ' + w.meaning + '. Повторите фразу целиком.',
      caption: 'Учебный журнал · ' + p.caption,
    });
  }
  for (const b of data.blocks)
    for (const e of [b.exercise, ...b.grammarRecall].filter(Boolean)) {
      if (!e.answer) {
        const [left, right] = e.prompt.split('____');
        if (right === undefined) continue;
        e.answer = e.completed.slice(left.length, e.completed.length - right.length);
        const original = data.blocks.find((x) => x.exercise?.id === e.id)?.exercise;
        e.options = original?.options ?? [e.answer, '—'];
        e.title = steps.get(e.id)?.title ?? 'Повторение формы';
      }
      bank.set(idFor(e.id), {
        skill: idFor(e.id),
        prompt: e.prompt,
        answer: e.answer,
        wrong: [...e.options.filter((o) => o !== e.answer), '—', '…'].slice(0, 2),
        feedback: e.explanation.slice(0, 550),
        caption: 'Учебный журнал · восстановите грамматическую форму.',
      });
    }
  for (const b of data.blocks.filter((b) => !b.conditional)) {
    const slug =
      'de-' +
      level.toLowerCase() +
      '-' +
      String(b.number).padStart(3, '0') +
      (b.alternate ? 'b' : '');
    const packageId = 'langplot.de.' + level.toLowerCase() + '.' + slug;
    const scenes = new Map(),
      resources = new Map(),
      characters = new Map(),
      notes = new Map();
    const previous =
      data.blocks.find(
        (x) => !x.conditional && x.number === b.number - 1 && x.alternate === b.alternate,
      ) ?? data.blocks.find((x) => !x.conditional && x.number === b.number - 1 && !x.alternate);
    const setting =
      level === 'A1'
        ? b.number < 3
          ? 'airport'
          : /аэропорт|вокзал|дорог|депо|парк|улиц/i.test(b.stage.at(-1))
            ? 'city'
            : 'school'
        : level === 'A2'
          ? b.number < 12
            ? 'city'
            : 'lab'
          : b.number > 95
            ? 'portal'
            : 'lab';
    const image = setting;
    const addResource = (key) => {
      resources.set(key, { id: key, path: art[key], mediaType: 'image' });
      return key;
    };
    function character(name) {
      const key =
        names[name] ?? 'person-' + createHash('sha256').update(name).digest('hex').slice(0, 10);
      if (!characters.has(key)) characters.set(key, { id: key, name, knownFacts: [] });
      if (!['practice', 'player'].includes(key) && name !== 'Языковая практика')
        atlasPeople.set(key, name);
      return key;
    }
    function make(id, layout, text, target, extra = {}) {
      assert(!scenes.has(id), slug + ': duplicate ' + id);
      const scene = {
        id,
        layout,
        phase:
          layout === 'task'
            ? 'practice'
            : layout === 'phone'
              ? 'phone'
              : layout === 'end'
                ? 'end'
                : layout === 'arrival'
                  ? 'arrival'
                  : 'dialogue',
        text,
        resourceId: addResource(image),
        marks: [],
        choices: target ? [{ id: 'next-' + id, label: 'Далее', target, setFlags: {} }] : [],
        ...extra,
      };
      scenes.set(id, scene);
      return id;
    }
    function branch(id, key, yes, no) {
      return make(id, 'branch', 'Продолжить', null, {
        choices: [yes, no].map((target, i) => ({
          id: id + '-' + i,
          label: 'Продолжить',
          target,
          setFlags: {},
          condition: { flag: key, equals: i === 0 },
        })),
      });
    }
    function attachMarks(text, items) {
      const used = new Set();
      return items.flatMap((note) => {
        const word = globalWords.get(note.key.slice(prefix.length + 1).toUpperCase());
        const p = word && globalPractice.get(word.id);
        const tokens =
          note.kind === 'grammar'
            ? [note.example]
            : [
                p?.answer,
                word?.title?.replace(/ [†+]$/, '').split(',')[0],
                word?.title?.replace(/^(der|die|das) /, '').split(',')[0],
              ];
        return tokens.filter(Boolean).flatMap((token) => {
          if (
            token.length < 2 ||
            /^[А-Яа-яЁё]/.test(token) ||
            token.length > 180 ||
            used.has(note.key)
          )
            return [];
          const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const match = new RegExp(
            '(?<![\\p{L}\\p{N}])' + escaped + '(?![\\p{L}\\p{N}])',
            'iu',
          ).exec(text);
          if (!match) return [];
          used.add(note.key);
          return [{ text: match[0], note: note.key }];
        });
      });
    }
    function line(id, name, text, target, caption) {
      const voice = createHash('sha256')
        .update(level + '\0' + text)
        .digest('hex')
        .slice(0, 24);
      spoken[voice] = text;
      const voiceId = 'voice-' + voice;
      resources.set(voiceId, {
        id: voiceId,
        path: `assets/voices/de-${level.toLowerCase()}/${voice}.mp3`,
        mediaType: 'audio',
      });
      const scene = make(id, 'line', text, target, {
        speakerId: character(name),
        voiceId,
        marks: attachMarks(text, [...notes.values()]),
        ...(caption ? { caption } : {}),
      });
      const old = oldTranslations.get(packageId + '\0' + id);
      translations.push({
        packageId,
        sceneId: id,
        source: text,
        translation: old?.source === text ? old.translation : '',
      });
      return scene;
    }
    function task(id, p, skill, next, feedback) {
      assert(p.options.includes(p.answer), slug + ' ' + id + ' answer ' + p.answer);
      make(id, 'task', p.prompt, null, {
        objectiveIds: [skill],
        caption: p.caption ?? 'Выберите подходящую форму.',
        exercise: {
          skill,
          correct: id + '-correct',
          feedback: feedback.slice(0, 550),
          review: false,
        },
        marks: attachMarks(p.prompt, [...notes.values()]),
        choices: [...new Set(p.options)].map((label, i) => ({
          id: label === p.answer ? id + '-correct' : id + '-wrong-' + i,
          label,
          target: label === p.answer ? next : id,
          setFlags: {},
        })),
      });
    }
    const all = [b, ...data.blocks.filter((x) => x.conditional && x.number === b.number)];
    for (const path of all) {
      const old = path.conditional ? 'iv.' : '';
      const words = path.words;
      const recalled = path.memory.flatMap((line) =>
        [...line.matchAll(/^(V\d{2}\.\d{2}) {2}/g)].map((m) => m[1]),
      );
      const practiceKeys = words.length
        ? words.map((w) => w.id)
        : [...new Set(recalled)].slice(0, 8);
      // New words have their complete active/receptive source exercise; recap
      // lessons retrieve earlier positions instead of inventing new vocabulary.
      for (const key of [...new Set([...practiceKeys, ...recalled])]) {
        const w = globalWords.get(key);
        if (!w) continue;
        notes.set(idFor(key), {
          key: idFor(key),
          kind: 'word',
          title: w.title.replace(/ [†+]$/, ''),
          meaning: w.meaning,
          example: w.example,
        });
      }
      const exercise = path.exercise ?? path.grammarRecall.find((e) => e.options && e.answer);
      const grammarKeys = [
        ...new Set([path.exercise?.id, ...path.grammarRecall.map((e) => e.id)].filter(Boolean)),
      ];
      for (const key of grammarKeys) {
        const e = data.blocks.find((x) => x.exercise?.id === key)?.exercise;
        if (e) notes.set(idFor(key), grammarNotes(e));
      }
      const stage = path.stage
        .filter(
          (t) =>
            !t.startsWith('После А · ') &&
            !t.startsWith('После Б · ') &&
            !t.startsWith('Вход без импорта'),
        )
        .join('\n');
      const stageOverrides = {
        146: 'Михаил держит командный прибор над столом. Эва готова записать передачу. Теперь важно, были ли права и независимая помощь подтверждены делом.',
        148: 'За стеклом слышно дыхание Михаила. Лена проверяет наружный выход. Эва просит вслух подтвердить состояние внутреннего замка.',
        149: 'Состояние кабины уже подтверждено. Если Михаил вышел, оба действия сохранят ему жизнь. Если он остался внутри, остановка запуска уничтожит закрытую кабину и убьёт его. Разрешение запуска оставит его живым и отдаст ему власть над сетью. Выбор будет записан отдельно от языковых заданий.',
        152: 'В двух списках разное число людей. Более короткий список нельзя считать полным без сверки у выхода. Незавершённую проверку можно исправить позже.',
        158: 'Семья из пропавшей строки найдена. Прежде чем закрывать область, можно дождаться подтверждения её выхода. Если прежняя сверка не завершена, закрытие без ответа оставит опасный пробел.',
        160: 'Артём готовит краткий доклад: что известно о людях и сети, какие задачи ещё не закрыты. Нельзя записывать подготовку как уже состоявшийся успех.',
        165: 'Освобождённые области закрываются по проверенному порядку. Лена и Артём сверяют каждое подтверждение. Оба способа контроля безопасны.',
        166: 'На экране появляется короткий путь без подтверждённого адреса. Он обещает сэкономить время, но нарушает проверенный порядок и может сорвать стабилизацию. Решение будет принято после языковой практики.',
        169: 'Последняя команда готова. Её результат зависит от завершённых проверок эвакуации и порядка закрытия. Два способа подтвердить команду не переписывают предыдущие поступки.',
        170: 'Пришло время прочесть итоговый отчёт. Он сохранит подтверждённые события, цену решений и вопросы, на которые ещё нет ответа.',
      };
      make(
        old + 'arrival',
        'arrival',
        level === 'B1' && !path.conditional && stageOverrides[path.number]
          ? stageOverrides[path.number]
          : noEditor(stage),
        previous ? old + 'memory-check' : old + 'line-1',
      );
      if (previous) {
        branch(old + 'memory-check', flag(previous.number), old + 'memory-a', old + 'memory-b');
        const memory = path.stage.filter((t) => /^После [АБ] · /.test(t));
        for (const [i, tag] of ['a', 'b'].entries())
          make(
            old + 'memory-' + tag,
            'reading',
            noEditor(
              (memory[i] ?? 'Ваш предыдущий выбор: ' + previous.decisions[i].text).replace(
                /^После [АБ] · /,
                '',
              ),
            ),
            old + 'line-1',
            { caption: 'Из предыдущего действия · память героя' },
          );
      }
      let extraState = old + 'listening';
      if (level === 'B1' && path.number === 146 && !path.conditional) {
        extraState = 'consent-check-r';
        branch(extraState, 'de.b1.rights', 'consent-check-p', 'consent-no');
        branch('consent-check-p', 'de.b1.proof', 'consent-yes', 'consent-no');
        line(
          'consent-yes',
          'Михаил',
          'Ich gebe den Zugang ab. Die Menschen dürfen selbst gehen.',
          'consent-confirm',
        );
        line('consent-confirm', 'Эва', 'Die Übergabe ist bestätigt.', old + 'listening');
        scenes.get('consent-confirm').choices[0].setFlags = { 'de.b1.consent': true };
        line(
          'consent-no',
          'Михаил',
          'Dann entscheide ich weiter. Ihr bekommt meinen Zugang nicht.',
          old + 'listening',
        );
        scenes.get('consent-no').choices[0].setFlags = { 'de.b1.consent': false };
      }
      if (level === 'B1' && path.number === 148 && !path.conditional) {
        extraState = 'door-check';
        branch(extraState, 'de.b1.consent', 'door-open', 'door-closed');
        line(
          'door-open',
          'Михаил',
          'Die Tür ist offen. Ich komme heraus.',
          old + 'listening',
          'Михаил снимает внутреннюю блокировку. Снаружи его принимает врач.',
        );
        line(
          'door-closed',
          'Михаил',
          'Ich starte jetzt. Dann kann niemand mehr alles verderben.',
          old + 'listening',
          'Кабина заперта. На экране: «Erzwungener Start vorbereitet».',
        );
      }
      for (const [i, d] of path.dialogue.entries())
        line(
          old + 'line-' + (i + 1),
          d.speaker,
          d.text,
          i === path.dialogue.length - 1 ? extraState : old + 'line-' + (i + 2),
        );
      const lq = /^(.*?) А: (.+)\. Б: (.+)\.$/.exec(path.listening.question);
      assert(lq, slug + ' listening: ' + path.listening.question);
      const afterListening = old + 'document';
      task(
        old + 'listening',
        {
          prompt: lq[1].replace('Послушайте сцену без текста. ', 'Вспомните диалог. '),
          options: [lq[2], lq[3]],
          answer: path.listening.answer === 'А' ? lq[2] : lq[3],
          caption: 'Понимание диалога',
        },
        prefix + '.listen',
        afterListening,
        'Посмотрите порядок реплик в диалоге и попробуйте ещё раз.',
      );
      const afterDoc = practiceKeys.length
        ? old + 'word-0'
        : exercise
          ? old + 'grammar'
          : old + 'form';
      const soundAt = path.memory.indexOf('Звук и чтение');
      const pronunciation = soundAt >= 0 ? path.memory[soundAt + 1] : undefined;
      make(
        old + 'document',
        'reading',
        path.document.text,
        pronunciation ? old + 'pronunciation' : afterDoc,
        { caption: path.document.title + ' · прочитайте документ' },
      );
      if (pronunciation)
        make(old + 'pronunciation', 'reading', pronunciation, afterDoc, {
          caption: 'Звук и чтение · повторите реплики вслух',
        });
      for (const [i, key] of practiceKeys.entries()) {
        const w = globalWords.get(key),
          p = globalPractice.get(key);
        assert(w && p, slug + key);
        line(
          old + 'word-' + i,
          'Языковая практика',
          w.example.replace(/^[A-Za-zÄÖÜäöüß]+: /, ''),
          old + 'vocab-' + i,
          (w.mode === 'А' ? 'Активное слово' : 'Узнавание') + ' · ' + w.title,
        );
        const target =
          i === practiceKeys.length - 1
            ? exercise
              ? old + 'grammar'
              : old + 'form'
            : old + 'word-' + (i + 1);
        task(
          old + 'vocab-' + i,
          practiceData(p, w),
          idFor(key),
          target,
          'Подумайте о значении «' + w.meaning + '». Правильная модель: ' + w.example,
        );
      }
      if (exercise) {
        task(
          old + 'grammar',
          {
            prompt: exercise.prompt,
            options: exercise.options,
            answer: exercise.answer,
            caption: exercise.title + (exercise.context ? ' · ' + exercise.context : ''),
          },
          idFor(exercise.id),
          old + 'grammar-reply',
          exercise.explanation,
        );
        line(
          old + 'grammar-reply',
          'Языковая практика',
          exercise.completed,
          old + 'decision',
          'Проверьте форму и повторите предложение целиком.',
        );
        grammarExamples[idFor(exercise.id)] = {
          source: exercise.completed,
          meaning: exercise.explanation,
        };
      } else
        make(
          old + 'form',
          'reading',
          'Найдите личный глагол в одной полной реплике. В главном утверждении он занимает вторую позицию; в общем вопросе — первую. Если сцена состоит из коротких формул, повторите знакомую полную фразу.',
          old + 'decision',
          { caption: 'Применение изученных форм' },
        );
      const decisionFlags = (i) => {
        const values = { [flag(path.number)]: i === 0 };
        if (path.number === routeStart - 1) values['story.route-f'] = i === 1;
        if (level === 'B1') {
          if ([122, 141, 145].includes(path.number) && i === 0) values['de.b1.rights'] = true;
          if ((path.number === 143 && i === 0) || (path.number === 144 && i === 1))
            values['de.b1.proof'] = true;
          if (path.number === 152) values['de.b1.checked'] = i === 0;
          if (path.number === 158 && i === 0) values['de.b1.checked'] = true;
          if (path.number === 157) values['de.b1.step157'] = true;
          if (path.number === 165) values['de.b1.step165'] = true;
          if (path.number === 166) values['de.b1.ordered'] = i === 0;
        }
        return values;
      };
      const consequence = (d, i) =>
        level === 'B1' && !path.conditional
          ? (consequences[path.number]?.[i] ?? noEditor(d.consequence))
          : noEditor(d.consequence);
      make(old + 'decision', 'choice', 'Как вы поступите?', null, {
        phase: 'ticket',
        caption:
          level === 'B1' && path.number === 149
            ? 'Последствия зависят от подтверждённого состояния кабины.'
            : 'Сюжетное решение · языковые ошибки его не меняют',
        choices: path.decisions.map((d, i) => ({
          id: old + 'decision-' + i,
          label: d.text,
          target: old + 'answer-' + i,
          setFlags: decisionFlags(i),
          journalEntry: consequence(d, i),
        })),
      });
      for (const [i, d] of path.decisions.entries()) {
        const target =
          level === 'B1' && path.number === 149 ? 'outcome-' + i : old + 'consequence-' + i;
        line(
          old + 'answer-' + i,
          path.dialogue.filter((d) => !['Артём', 'Михаил', 'Игрок'].includes(d.speaker)).at(-1)
            ?.speaker ?? path.contact,
          d.reply,
          target,
        );
        make(old + 'consequence-' + i, 'reading', consequence(d, i), old + 'converge');
        if (level === 'B1' && path.number === 149) {
          branch('outcome-' + i, 'de.b1.consent', 'outcome-open-' + i, 'outcome-closed-' + i);
          make(
            'outcome-open-' + i,
            'reading',
            'Михаил вышел из кабины. Его принимает врач. Власть над сетью передана независимой группе.',
            old + 'consequence-' + i,
          );
          scenes.get('outcome-open-' + i).choices[0].setFlags = {
            'de.b1.regime': false,
            'de.b1.alive': true,
          };
          make(
            'outcome-closed-' + i,
            'reading',
            i === 0
              ? 'Артём отдаёт команду остановить запуск. Закрытая кабина уничтожена. Михаил погиб. Его прибывшая старшая версия остаётся отдельным задержанным.'
              : 'Артём разрешает запуск. Михаил выходит живым; чужие маршруты подчиняются его командам. Предотвратить новую власть в этом окне уже нельзя.',
            old + 'consequence-' + i,
          );
          scenes.get('outcome-closed-' + i).choices[0].setFlags = {
            'de.b1.regime': i === 1,
            'de.b1.alive': i === 1,
          };
        }
      }
      const convergence = path.convergence.filter(
        (t) =>
          ![
            'После схождения',
            'Два полностью заданных состояния',
            'Зелёный сигнал',
            'Красный сигнал',
          ].includes(t),
      );
      if (path.number === routeEnd + 1 && convergence.length >= 2) {
        branch(old + 'converge', 'story.route-f', old + 'route-f', old + 'route-d');
        for (const [i, tag] of ['d', 'f'].entries())
          make(old + 'route-' + tag, 'reading', convergence[i], 'gate');
      } else
        make(
          old + 'converge',
          'reading',
          'Сведения и ваш выбор записаны в журнале. Перед следующим шагом проверьте сообщения.',
          'gate',
        );
    }
    if (all.length > 1) {
      // Arrival itself is a branch so an IV save never flashes the successful
      // timeline, even on refresh. All language tasks remain common in content.
      branch('entry', 'de.b1.regime', 'iv.arrival', 'arrival');
    }
    make('gate', 'gate', 'Короткая пауза перед разговором.', 'phone');
    make('phone', 'phone', 'Новое сообщение', null, {
      choices: [
        {
          id: 'finish',
          label: 'Завершить урок',
          target: b.number === last ? 'epilogue-entry' : 'end',
          setFlags: {},
        },
      ],
    });
    if (b.number === last) {
      let endings;
      if (level === 'B1') {
        endings = [];
        let current;
        for (const text of data.epilogues) {
          if (text === 'Проверяемые условия развязки') break;
          if (/^(?:I |II |III |IV )/.test(text)) {
            current = { title: text, paragraphs: [] };
            endings.push(current);
          } else if (!text.startsWith('Услов') && current) current.paragraphs.push(text);
        }
        branch('epilogue-entry', 'de.b1.regime', 'epilogue-3-0', 'final-checked');
        branch('final-checked', 'de.b1.checked', 'final-157', 'epilogue-2-0');
        branch('final-157', 'de.b1.step157', 'final-165', 'epilogue-2-0');
        branch('final-165', 'de.b1.step165', 'final-order', 'epilogue-2-0');
        branch('final-order', 'de.b1.ordered', 'final-alive', 'epilogue-2-0');
        branch('final-alive', 'de.b1.alive', 'epilogue-0-0', 'epilogue-1-0');
      } else {
        endings = [];
        let current;
        for (const text of data.epilogues) {
          if (!current || (!/[.!?»]$/.test(text) && !text.startsWith('Услов'))) {
            current = { title: text, paragraphs: [] };
            endings.push(current);
          } else current.paragraphs.push(text.replace(/^Условие: ?(?:выбор )?\d+[АБ]\. /, ''));
        }
        assert.equal(endings.length, 2, level + ' endings');
        branch('epilogue-entry', flag(last), 'epilogue-0-0', 'epilogue-1-0');
      }
      for (const [i, ending] of endings.entries())
        for (const [j, text] of ending.paragraphs.entries()) {
          const target =
            j === ending.paragraphs.length - 1 ? 'end' : 'epilogue-' + i + '-' + (j + 1);
          if (level === 'B1' && i === 2 && text.startsWith('Если Михаил жив')) {
            branch('epilogue-' + i + '-' + j, 'de.b1.alive', 'epilogue-alive', 'epilogue-dead');
            make(
              'epilogue-alive',
              'reading',
              'Михаил жив. Под надзором и без особого доступа он помогает сверять сообщения.',
              target,
              { caption: ending.title },
            );
            make(
              'epilogue-dead',
              'reading',
              'Михаил погиб. В архиве остаётся только его старая запись с указанным годом. Это не новый ответ друга.',
              target,
              { caption: ending.title },
            );
          } else
            make('epilogue-' + i + '-' + j, 'reading', text, target, { caption: ending.title });
        }
    }
    make(
      'end',
      'end',
      b.number === last
        ? 'История завершена. Сохранённые решения, материалы уроков и журнал останутся доступны. Повторение языка можно продолжать отдельно от сюжета.'
        : 'Урок завершён. Теория и словарь доступны на странице курса.',
      null,
      { terminal: true },
    );
    const carried = Array.from({ length: b.number - 1 }, (_, i) => flag(i + 1)).concat(
      'story.route-f',
    );
    if (level === 'B1')
      carried.push(
        ...[
          'rights',
          'proof',
          'consent',
          'regime',
          'alive',
          'checked',
          'step157',
          'step165',
          'ordered',
        ].map((f) => 'de.b1.' + f),
      );
    const contact = character(b.contact === 'Игрок' ? 'Личный учебный журнал' : b.contact);
    const grammarKeySet = [...notes.values()].filter((n) => n.kind === 'grammar').map((n) => n.key);
    if (!grammarKeySet.length) {
      const original = data.grammar.find((g) => b.passport.includes(g.id)) ?? data.grammar[0];
      const g = original.steps[0];
      const n = {
        key: idFor(original.id + '.1'),
        kind: 'grammar',
        title: original.title,
        meaning: g.explanation,
        example: g.example,
      };
      notes.set(n.key, n);
      grammarKeySet.push(n.key);
    }
    const contactContext =
      'Обсуждайте только увиденную сцену и документ «' +
      b.document.title +
      '»: ' +
      b.document.text +
      '\nВы знаете только произнесённое при вас и переданные вам сведения. Не раскрывайте будущие события. Учебные примеры не являются фактами сюжета.\n' +
      b.memory.find((l) => l.startsWith('Два хода:'));
    const phoneVariants =
      all.length > 1
        ? [
            {
              when: { flag: 'de.b1.regime', equals: true },
              contact: character(all[1].contact),
              role: 'Текущая беседа · линия сохранённой власти',
              context:
                'Продолжение после разрешённого запуска. Михаил контролирует сеть; независимой победы не было. Обсуждайте документ: ' +
                all[1].document.text,
              openings: [all[1].opening, all[1].opening],
              reply: all[1].reply,
            },
          ]
        : [];
    const content = {
      schemaVersion: 4,
      manifest: {
        id: packageId,
        version: '1.0.0',
        title: b.title,
        language: 'de',
        level,
        status: 'draft',
        description:
          data.title + ' · урок ' + b.number + (b.alternate ? ' · альтернативный путь' : ''),
      },
      entrySceneId: all.length > 1 ? 'entry' : 'arrival',
      characters: [...characters.values()],
      learningObjectives: [...notes.values()]
        .map((n) => ({ id: n.key, description: n.meaning }))
        .concat({ id: prefix + '.listen', description: 'Понимание реплик и порядка диалога' }),
      resources: [...resources.values()],
      scenes: [...scenes.values()],
      lesson: {
        notes: [...notes.values()],
        gate: 'gate',
        phone: 'phone',
        decisionFlag: flag(b.number),
        openings: [b.opening, b.opening],
        carryFlags: carried,
        contact,
        contactRole:
          b.number >= 169 && level === 'B1'
            ? 'Сохранённая беседа · до последнего перехода'
            : 'Сообщение или короткая записка',
        phoneContext: contactContext,
        reply: b.reply,
        presentation: {
          location:
            level === 'A1'
              ? 'Линденфельд · 2027'
              : level === 'A2'
                ? 'Линденфельд · 2038'
                : 'Линденфельд · 2042',
          time: 'Право на завтра',
          duration: '10–15 минут',
          finishTitle: 'Урок ' + b.number + ' завершён',
        },
        initialFlags:
          b.number >= routeStart && b.number <= routeEnd ? { 'story.route-f': b.alternate } : {},
        exportFlags: [
          'story.route-f',
          ...carried.filter((f) => f.startsWith('de.b1.') && !f.includes('.choice-')),
        ],
        settingVariants: [],
        reviewTemplates: [],
        phoneVariants,
      },
    };
    write('content/lessons/' + slug + '.json', content);
    lessonTopics[slug] = {
      grammarKeys: grammarKeySet,
      vocabulary: [
        b.words.length
          ? b.topic
          : 'Повторение: ' +
            [...new Set(recalledTopics(b, globalWords, data))].slice(0, 3).join('; '),
      ],
    };
    const first = content.scenes.find((s) => s.id === 'arrival');
    const lastScene = content.scenes.find((s) => s.terminal);
    chapters.push({
      packageId,
      goal: 'Разберите сцену «' + b.title + '» и отделите подтверждённое от предположений.',
      recap: 'Завершена глава «' + b.title + '». Решения и увиденные источники сохранены ниже.',
      sources: [sourceFor(content, lastScene)],
    });
    discoveries.push({
      id: slug + '-setting',
      kind: 'observation',
      text: first.text,
      characters: [],
      sources: [sourceFor(content, first)],
    });
    for (const s of content.scenes.filter(
      (s) =>
        s.id.startsWith('consequence-') ||
        s.id.startsWith('iv.consequence-') ||
        /^epilogue-\d-\d+$/.test(s.id),
    ))
      discoveries.push({
        id: slug + '-' + s.id,
        kind: 'observation',
        text: s.text,
        characters: [],
        sources: [sourceFor(content, s)],
      });
  }
  write(`.local/german-courses/${level}-speech.json`, spoken);
  write(supportFile, {
    schemaVersion: 1,
    language: 'de',
    level,
    lines: translations,
    vocabulary: [
      ...new Map(
        [...globalWords.values()].map((w) => [
          w.title.replace(/ [†+]$/, '') + '\0' + w.meaning,
          { title: w.title.replace(/ [†+]$/, ''), meaning: w.meaning, example: w.example },
        ]),
      ).values(),
    ],
  });
  write(`content/courses/de-${level.toLowerCase()}-review.json`, [...bank.values()]);
  write(`.local/german-courses/${level}-lesson-topics.json`, lessonTopics);
  const sections = [];
  for (let number = 1; number <= last; number += 10) {
    const first = data.blocks.find((b) => !b.alternate && !b.conditional && b.number === number),
      end = Math.min(number + 9, last);
    sections.push({
      title: 'Часть ' + (sections.length + 1) + ' · ' + first.title,
      lessons: Array.from({ length: end - number + 1 }, (_, i) => {
        const n = number + i,
          slug = 'de-' + level.toLowerCase() + '-' + String(n).padStart(3, '0');
        return {
          number: n,
          slug,
          ...(routeNumbers.includes(n)
            ? {
                routes: [
                  { route: 'D', slug },
                  { route: 'F', slug: slug + 'b' },
                ],
              }
            : {}),
        };
      }),
    });
  }
  catalog.push({ language: 'de', level, title: data.title, sections });
  const firstArt = '/' + art[level === 'A1' ? 'airport' : level === 'A2' ? 'lab' : 'portal'];
  const roles = {
    artjom: level === 'A1' ? 'Студент языковой школы' : 'Инженер и исследователь',
    michail: 'Друг Артёма',
    lena: level === 'A1' ? 'Помощница языковой школы' : 'Инженер',
    mara: 'Незнакомая женщина',
    sofia: 'Координатор школы',
    emre: 'Однокурсник',
    eva: 'Прибывшая женщина',
    robert: 'Собеседник команды',
  };
  const people = [...atlasPeople].map(([id, name]) => ({
    id,
    name,
    role: roles[id] ?? 'Участник истории',
    description: roles[id]
      ? name + ' появляется в истории как ' + roles[id].toLowerCase() + '.'
      : 'Здесь собраны только его уже увиденные реплики.',
    aliases: [name],
    initial: id === (level === 'A2' ? 'michail' : 'artjom'),
  }));
  write(`content/courses/de-${level.toLowerCase()}-story.json`, {
    schemaVersion: 1,
    title: data.title,
    introduction: data.introduction,
    background: [],
    prologue: [
      {
        id: 'opening',
        eyebrow: 'Право на завтра · ' + level,
        title: data.title,
        paragraphs: [data.introduction],
        image: firstArt,
        imageAlt: 'Место действия курса',
        imagePosition: 'center',
      },
    ],
    characters: people,
    chapters,
    discoveries,
  });
  console.log(level, {
    lessons: last,
    packages: data.blocks.filter((b) => !b.conditional).length,
    conditional: data.blocks.filter((b) => b.conditional).length,
    vocabulary: globalWords.size,
    lines: translations.length,
    voices: Object.keys(spoken).length,
  });
}
write('content/courses/catalog.json', catalog);
function recalledTopics(b, words, data) {
  const keys = [
    ...new Set(
      b.memory.flatMap((line) => [...line.matchAll(/^(V\d{2})\.\d{2}/g)].map((m) => m[1])),
    ),
  ];
  return keys.map(
    (key) =>
      data.blocks.find((b) => b.words.some((w) => w.id.startsWith(key + '.')))?.topic ??
      'Знакомая лексика',
  );
}
