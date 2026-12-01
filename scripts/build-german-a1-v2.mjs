/** Assemble the hand-written edition. Never changes imported legacy packages. */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { details } from '../content/editorial/de-a1-v2/grammar-details.mjs';
const read = (p) => JSON.parse(readFileSync(p, 'utf8'));
const write = (p, v) => writeFileSync(p, JSON.stringify(v, null, 2) + '\n');
const source = read('content/editorial/de-a1-v2/source.json');
const edition = read('content/editorial/de-a1-v2/edition.json');
const legacySupport = read('content/courses/de-a1-language-support.json');
const legacyGuide = read('content/courses/de-a1-study-guide.json');
const oldLines = new Map(legacySupport.lines.map((l) => [l.packageId + '\0' + l.sceneId, l]));
const editorial = new Map();
let unit;
for (const raw of readFileSync('content/editorial/de-a1-v2/script.txt', 'utf8').split(/\r?\n/)) {
  if (!raw.trim()) continue;
  if (raw.startsWith('# ')) {
    const [id, background, title] = raw.slice(2).split('|');
    assert(!editorial.has(id), id);
    unit = { id, background, title, lines: [] };
    editorial.set(id, unit);
  } else if (raw.startsWith('! ')) unit.stage = raw.slice(2);
  else {
    const [who, text, translation] = raw.split('|');
    assert(who && text && translation, raw);
    const [speaker, emotion = 'neutral'] = who.split('/');
    unit.lines.push({ speaker, text, translation, emotion });
  }
}
const grammar = new Map();
const recalls = new Map(
  readFileSync('content/editorial/de-a1-v2/grammar-recalls.txt', 'utf8')
    .split(/\r?\n/)
    .filter((l) => l && !l.startsWith('#'))
    .map((raw) => {
      const [n, key, speaker, prompt, answer, wrong, caption, translation] = raw.split('|');
      assert(n && key && speaker && prompt && answer && wrong && caption && translation, raw);
      return [n, { key, speaker, prompt, answer, options: [answer, wrong], caption, translation }];
    }),
);
const reviewPackages = [];
const spans = readFileSync('content/editorial/de-a1-v2/grammar-spans.txt', 'utf8')
  .split(/\r?\n/)
  .filter((l) => l && !l.startsWith('#'))
  .map((l) => {
    const [source, key, text] = l.split('|');
    return { source, key, text };
  });
const taskLines = new Map();
for (const raw of readFileSync('content/editorial/de-a1-v2/task-lines.txt', 'utf8').split(
  /\r?\n/,
)) {
  if (!raw || raw.startsWith('#')) continue;
  const [n, key, speaker, text, mask, translation, caption, mode] = raw.split('|');
  assert(n && key && speaker && text && mask && translation && caption, raw);
  taskLines.set(n + '-' + key, {
    speaker,
    text,
    mask: mask.split('~'),
    translation,
    caption,
    emotion: 'neutral',
    mode,
  });
}
for (const raw of readFileSync('content/editorial/de-a1-v2/grammar-tasks.txt', 'utf8').split(
  /\r?\n/,
)) {
  if (!raw || raw.startsWith('#')) continue;
  const [n, prompt, answer, wrong, caption, translation] = raw.split('|');
  grammar.set(Number(n), { prompt, answer, options: [answer, wrong], caption, translation });
}
const names = {
  A: ['artjom', 'Артём'],
  L: ['lena', 'Лена'],
  M: ['mara', 'Мара'],
  E: ['emre', 'Эмре'],
  S: ['sofia', 'София'],
  I: ['information', 'Сотрудница справочной'],
  U: ['stranger', 'Представитель Nordweg'],
  W: ['waiter', 'Официант'],
  V: ['seller', 'Продавец'],
  Q: ['market-clerk', 'Работник рынка'],
  D: ['driver', 'Водитель'],
  H: ['hotel-clerk', 'Администратор отеля'],
  R: ['representative', 'Менеджер Nordweg'],
  B: ['boy', 'Мальчик'],
  P: ['policewoman', 'Полицейская'],
  N: ['depot-clerk', 'Дежурный депо'],
  K: ['school-clerk', 'Госпожа Брандт'],
};
names.C = ['clothes-seller', 'Продавец магазина'];
const codeFor = (name, n) =>
  name === 'Продавец'
    ? n === 66
      ? 'C'
      : 'V'
    : name === 'Сотрудница'
      ? n === 108
        ? 'K'
        : 'I'
      : name === 'Сотрудник'
        ? n === 71
          ? 'Q'
          : 'N'
        : name === 'Незнакомец'
          ? 'U'
          : name === 'Администратор'
            ? 'H'
            : name === 'Представитель'
              ? 'R'
              : Object.keys(names).find((k) => names[k][1] === name) ||
                { Водитель: 'D', Мальчик: 'B', Полицейская: 'P' }[name];
const bgAliases = {
  'airport-desk': 'frankfurt-arrivals',
  'school-printer': 'school-office-day',
  'classroom-desk': 'classroom-day',
  'bedroom-day': 'bedroom-day',
  'dorm-hall-day': 'dorm-entrance-evening',
  'dorm-stairs-day': 'dorm-entrance-evening',
  'school-stairwell': 'school-corridor',
  'school-noticeboard': 'school-corridor',
  'school-copier': 'school-office-day',
  'school-cloakroom': 'school-corridor',
  'kitchen-morning': 'kitchen-day',
  'kitchen-evening': 'kitchen-night',
  'school-entrance-day': 'school-entrance-day',
  'school-entrance-evening': 'dorm-entrance-evening',
  'school-entrance-dawn': 'school-entrance-day',
  'school-clock': 'school-office-day',
  'school-calendar': 'school-office-day',
  'courtyard-summer-photo': 'courtyard-day',
  'courtyard-evening': 'courtyard-day',
  'library-door': 'town-square',
  'school-computer': 'school-office-evening',
  'nordweg-exterior': 'nordweg-exterior',
  'market-path': 'market-day',
};
bgAliases['passage-night'] = 'passage-night-v2';
const imagePath = (id) => 'assets/german/a1-v2/' + (bgAliases[id] ?? id) + '.webp';
const flag = (n) => 'de.a1.choice-' + n;
const skill = (id) => 'de.a1.' + id.toLowerCase();
const allWords = new Map(source.blocks.flatMap((b) => b.words).map((w) => [w.id, w]));
const allPractices = new Map(source.blocks.flatMap((b) => b.practices).map((p) => [p.id, p]));
const oldBank = read('content/courses/de-a1-review.json');
const manifestPath = 'apps/web/public/assets/voices/de-a1-gemini/manifest.json';
const audio = existsSync(manifestPath) ? read(manifestPath) : { clips: {} };
const voiceKey = (speaker, text, delivery = 'neutral') =>
  createHash('sha256')
    .update(speaker + '\0' + text + (delivery === 'neutral' ? '' : '\0' + delivery))
    .digest('hex')
    .slice(0, 24);
const baseCatalog = read('content/courses/catalog.json').find(
  (c) => c.language === 'de' && c.level === 'A1',
);
const catalog = {
  language: 'de',
  level: 'A1',
  title: 'Первый день',
  edition: 'first-day-2026',
  prologue: true,
  sections: baseCatalog.sections.map((s) => ({ title: s.title, lessons: [] })),
};
const support = {
  version: legacySupport.version,
  language: 'de',
  level: 'A1',
  lines: [],
  vocabulary: legacySupport.vocabulary.map((word) => ({
    ...word,
    example: word.example.replace(/^[A-Za-zÄÖÜäöüß]+(?: (?:fragt|sagt))?: /, ''),
  })),
};
// Preserve the actual support schema's discriminator, including future additions.
for (const [k, v] of Object.entries(legacySupport))
  if (!['lines', 'vocabulary'].includes(k)) support[k] = v;
const guide = { ...legacyGuide, lessons: {} };
const topicNames = new Map(
  readFileSync('content/editorial/de-a1-v2/topics.txt', 'utf8')
    .trim()
    .split(/\r?\n/)
    .map((l) => l.split('|')),
);
for (const article of guide.grammar) {
  const id = article.key.split('.').slice(-2, -1)[0].toUpperCase();
  const d = details[id];
  assert(d, article.key);
  article.sections.push({
    title: 'Формы и смысл в разговоре',
    paragraphs: [d.text],
    table: { headers: d.headers, rows: d.rows },
    examples: [],
  });
}
const sourceMap = [];
const variants = read('content/editorial/de-a1-v2/conditional-lines.json');
const phones = new Map(
  readFileSync('content/editorial/de-a1-v2/phone.txt', 'utf8')
    .split(/\r?\n/)
    .filter((s) => s && !s.startsWith('#'))
    .map((s) => {
      const [n, speaker, a, b, reply] = s.split('|');
      assert(n && speaker && a && b && reply, s);
      return [n, { speaker, openings: [a, b], reply }];
    }),
);
const metrics = [];
const speechBindings = [];
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function findToken(text, tokens) {
  for (const token of tokens.filter(Boolean)) {
    if (token.length < 2 || token.length > 180 || /[А-Яа-я]/.test(token)) continue;
    const m = new RegExp('(?<![\\p{L}\\p{N}])' + escape(token) + '(?![\\p{L}\\p{N}])', 'iu').exec(
      text,
    );
    if (m) return m[0];
  }
}
function replaceToken(text, token) {
  return text.replace(
    new RegExp('(?<![\\p{L}\\p{N}])' + escape(token) + '(?![\\p{L}\\p{N}])', 'u'),
    '____',
  );
}
function wordToken(text, w) {
  if (!w) return;
  if (w.id === 'V28.04')
    return /\b([Ss]ie) (?:ist|kommt|war|steht|arbeitet|liegt|kann)\b/u.exec(text)?.[1];
  if (w.id === 'V28.05') return /\b(Es) (?:ist|war)\b/u.exec(text)?.[1];
  if (w.id === 'V28.08') return text === 'Sie warten draußen.' ? 'Sie' : undefined;
  if (w.id === 'V28.09') return /\bSie sind von der Information\?/u.test(text) ? 'Sie' : undefined;
  return findToken(text, [
    allPractices.get(w.id)?.answer,
    w.title
      .split(',')[0]
      .replace(/ \([^)]*\)/g, '')
      .replace(/^(der|die|das) /, ''),
  ]);
}
function reviewWrong(skill, answer, existing = []) {
  const old = oldBank.find((t) => t.skill === skill);
  const explicit = { 'de.a1.v28.08': ['Er', 'Du'], 'de.a1.v28.14': ['euer', 'mein'] }[skill] ?? [];
  const family = skill.slice(0, skill.lastIndexOf('.'));
  const candidates = oldBank
    .filter(
      (t) =>
        t.skill.startsWith(family + '.') && /[а-яё]/i.test(t.answer) === /[а-яё]/i.test(answer),
    )
    .map((t) => t.answer);
  const wrong = [...new Set([...explicit, ...existing, ...old.wrong, old.answer, ...candidates])]
    .filter((t) => t !== answer)
    .slice(0, 2);
  assert(wrong.length === 2, skill + ' distinct distractors');
  return wrong;
}
function practice(p) {
  const m = /^(.*?)  \[([^\]]+)\]$/.exec(p.text);
  return m
    ? {
        prompt: m[1].replace(/^[A-Za-zÄÖÜäöüß]+: /, ''),
        options: m[2].split('; '),
        answer: p.answer,
      }
    : null;
}
function unitLines(b, e) {
  const oldId =
    'langplot.de.a1.de-a1-' + String(b.number).padStart(3, '0') + (b.alternate ? 'b' : '');
  return [
    ...b.dialogue.map((l, i) => {
      const prior = oldLines.get(oldId + '\0line-' + (i + 1));
      assert(prior?.source === l.text && prior.translation, oldId + ' line ' + i);
      return {
        speaker: codeFor(l.speaker, b.number),
        text: l.text,
        translation: prior.translation,
        emotion: 'neutral',
      };
    }),
    ...e.lines,
  ];
}
mkdirSync('content/lessons', { recursive: true });
mkdirSync('.local/german-a1-v2', { recursive: true });
for (let number = 1; number <= 55; number++)
  for (const alternate of [false, ...(number >= 36 && number <= 39 ? [true] : [])]) {
    const nums = [number * 2 - 1, number * 2];
    const blocks = nums.map((n) =>
      source.blocks.find((b) => b.number === n && b.alternate === alternate),
    );
    assert(blocks.every(Boolean), number);
    const edits = blocks.map((b) => editorial.get(String(b.number) + (b.alternate ? 'b' : '')));
    assert(
      edits.every((e) => e?.lines.length === 8),
      'Eight bespoke lines per original scene: ' + number,
    );
    const slug = 'de-a1-v2-' + String(number).padStart(3, '0') + (alternate ? 'b' : '');
    const packageId = 'langplot.de.a1.' + slug;
    const notes = new Map(),
      resources = new Map(),
      characters = new Map(),
      scenes = [];
    const srcPackages = blocks.map((b) =>
      read(
        'content/lessons/de-a1-' +
          String(b.number).padStart(3, '0') +
          (b.alternate ? 'b' : '') +
          '.json',
      ),
    );
    for (const old of srcPackages) for (const note of old.lesson.notes) notes.set(note.key, note);
    const addResource = (id, path, mediaType = 'image') => {
      resources.set(id, { id, path, mediaType });
      return id;
    };
    const bg = (id) => addResource('bg-' + (bgAliases[id] ?? id), imagePath(id));
    let currentBg = bg(edits[0].background);
    function character(code) {
      const [id, label] = names[code] ?? [];
      assert(id, 'Unknown role ' + code);
      const name = id === 'mara' && nums[1] < 59 ? 'Незнакомка' : label;
      characters.set(id, { id, name, knownFacts: [] });
      return id;
    }
    function make(id, layout, text, target, extra = {}) {
      const s = {
        id,
        text,
        layout,
        phase:
          layout === 'task'
            ? 'practice'
            : layout === 'phone'
              ? 'phone'
              : layout === 'arrival'
                ? 'arrival'
                : layout === 'end'
                  ? 'end'
                  : 'dialogue',
        resourceId: currentBg,
        marks: [],
        choices: target ? [{ id: 'next', label: 'Далее', target, setFlags: {} }] : [],
        ...extra,
      };
      scenes.push(s);
      return s;
    }
    function marks(text) {
      return [...notes.values()].flatMap((n) => {
        const w = allWords.get(n.key.replace(/^de.a1./, '').toUpperCase());
        const token = n.kind === 'grammar' ? findToken(text, [n.example]) : wordToken(text, w);
        return token ? [{ text: token, note: n.key }] : [];
      });
    }
    function line(id, l, target, caption) {
      const speaker = character(l.speaker),
        emotion = l.emotion === 'wary' ? 'concerned' : l.emotion;
      const s = make(id, 'line', l.text, target, {
        speakerId: speaker,
        caption,
        marks: marks(l.text),
      });
      const sourceKey = /^u(\d+)-/.exec(id)?.[1] + (alternate ? 'b' : '');
      for (const span of spans.filter(
        (span) => span.source === sourceKey && l.text.includes(span.text),
      )) {
        const key = skill(span.key);
        assert(notes.has(key), 'Grammar note ' + key);
        s.marks.push({ text: span.text, note: key });
      }
      const face = ['lena', 'mara', 'emre', 'sofia'].includes(speaker) ? emotion : 'neutral';
      if (speaker !== 'artjom')
        s.portraitId = addResource(
          'portrait-' + speaker + '-' + face,
          'assets/german/a1-v2/' + speaker + '-' + face + '.webp',
        );
      const key = voiceKey(speaker, l.text, l.emotion),
        clip = audio.clips[key];
      if (clip?.text === l.text && clip.speaker === speaker && clip.protocol)
        s.voiceId = addResource('voice-' + key, clip.path, 'audio');
      support.lines.push({ packageId, sceneId: id, source: l.text, translation: l.translation });
      speechBindings.push({
        packageId,
        slug,
        sceneId: id,
        speaker,
        text: l.text,
        emotion: l.emotion,
        key,
      });
      return s;
    }
    function branch(id, key, yes, no) {
      return make(id, 'branch', 'Продолжить', null, {
        choices: [true, false].map((value) => ({
          id: value ? 'yes' : 'no',
          label: 'Продолжить',
          target: value ? yes : no,
          setFlags: {},
          condition: { flag: key, equals: value },
        })),
      });
    }
    function task(id, p, sk, target, speaker) {
      const options = [...new Set(p.options)];
      assert(options.includes(p.answer), id);
      // Alternation is deterministic; answer position is not always the first.
      if (parseInt(createHash('md5').update(id).digest('hex').slice(0, 2), 16) % 2)
        options.reverse();
      return make(id, 'task', p.prompt, null, {
        phase: sk.includes('.g') ? 'grammar' : 'practice',
        objectiveIds: [sk],
        speakerId: speaker ? character(speaker) : undefined,
        caption: p.caption,
        marks: marks(p.prompt),
        exercise: {
          skill: sk,
          correct: 'correct',
          feedback:
            p.feedback ??
            'Noch einmal, bitte. ' +
              (notes.get(sk)?.meaning ?? 'Проверьте форму и попробуйте ещё раз.'),
          review: false,
        },
        choices: options.map((label, i) => ({
          id: label === p.answer ? 'correct' : 'wrong-' + i,
          label,
          target: label === p.answer ? target : id,
          setFlags: {},
        })),
      });
    }
    let active = 0,
      integrated = 0;
    for (const [bi, b] of blocks.entries()) {
      const e = edits[bi],
        base = 'u' + b.number,
        ls = unitLines(b, e),
        entry = bi === 0 ? 'arrival' : base + '-arrival';
      for (const span of spans.filter(
        (span) => span.source === String(b.number) + (alternate ? 'b' : ''),
      )) {
        const key = skill(span.key);
        if (!notes.has(key)) {
          const original = source.blocks.find((x) => x.exercise?.id === span.key).exercise;
          notes.set(key, {
            key,
            kind: 'grammar',
            title: original.title,
            meaning: original.explanation,
            example: span.text,
          });
        }
        if (span.key === 'G32.1')
          notes.get(key).meaning =
            'Sehr — очень; zu — слишком, это мешает цели. Готовые сравнения: größer — больше, dicker — толще; viel dicker — гораздо толще. Второй объект вводится через als. После sein сравнительная форма не получает окончания рода.';
        if (span.key === 'G08.2')
          notes.get(key).meaning =
            'Perfekt: личная форма haben/sein и Partizip II в конце. Ich habe gelernt — я учил; ich bin gekommen — я пришёл. В показаниях: habe gesehen — видел, habe geschrieben — написал, habe gemacht — сделал, habe gegessen — поел. Это готовые частотные формы; не угадывайте новые причастия.';
      }
      currentBg = bg(e.background);
      const previous = b.number - 1;
      make(entry, 'arrival', e.stage, previous > 0 ? base + '-memory' : base + '-l0', {
        caption: e.title,
      });
      if (previous > 0) {
        branch(base + '-memory', flag(previous), base + '-memory-a', base + '-memory-b');
        for (const [i, tag] of ['a', 'b'].entries()) {
          const remembered = b.stage.find((t) =>
            t.startsWith('После ' + (i === 0 ? 'А' : 'Б') + ' · '),
          );
          make(
            base + '-memory-' + tag,
            'reading',
            remembered?.replace(/^После [АБ] · /, '').replace(/ В памяти героя:.*$/, '') ??
              'Вы продолжаете проверку вместе с выбранным помощником.',
            base + '-l0',
            { caption: 'Ранее принятое решение' },
          );
        }
      }
      const tasksByLine = new Map(),
        fallback = [];
      const words = b.words.length
        ? b.words
        : [...allWords.values()]
            .filter(
              (w) =>
                w.mode === 'А' &&
                !/^V(?:28|29|31)\./.test(w.id) &&
                !['Bank', 'Karte', 'Morgen', 'schwer', 'leicht', 'sein'].includes(
                  w.title.split(',')[0].replace(/^(der|die|das) /, ''),
                ) &&
                ls.some((l) => wordToken(l.text, w)),
            )
            .slice(0, 4);
      for (const w of words)
        if (!notes.has(skill(w.id)))
          notes.set(skill(w.id), {
            key: skill(w.id),
            kind: 'word',
            title: w.title,
            meaning: w.meaning,
            example: w.example,
          });
      for (const w of words) {
        if (w.mode !== 'А') continue;
        const p = practice(allPractices.get(w.id));
        if (!p) continue;
        active++;
        const index = ls.findIndex((l) => wordToken(l.text, w));
        if (index >= 0) {
          const token = wordToken(ls[index].text, w);
          const adapted = {
            ...p,
            answer: token,
            options: [token, ...p.options.filter((o) => o !== p.answer && o !== token)],
            prompt: replaceToken(ls[index].text, token),
            caption: 'Ответить в разговоре · ' + w.meaning,
          };
          const list = tasksByLine.get(index) ?? [];
          list.push({ w, p: adapted });
          tasksByLine.set(index, list);
          integrated++;
        } else
          fallback.push({
            w,
            p: { ...p, caption: 'Пометка к сцене «' + b.document.title + '» · ' + w.meaning },
          });
      }
      for (const [i, l] of ls.entries()) {
        const tasks = tasksByLine.get(i) ?? [];
        const id = base + '-l' + i;
        const next = i === ls.length - 1 ? base + '-document' : base + '-l' + (i + 1);
        if (tasks.length) {
          for (const [j, { w, p }] of tasks.entries())
            task(
              j === 0 ? id : id + '-task' + j,
              p,
              skill(w.id),
              j === tasks.length - 1 ? id + '-said' : id + '-task' + (j + 1),
              l.speaker,
            );
          line(id + '-said', l, next);
        } else line(id, l, next);
      }
      const recall = recalls.get(String(b.number) + (b.alternate ? 'b' : ''));
      const gs = grammar.get(b.number) ?? recall,
        g =
          b.exercise ??
          (recall && source.blocks.find((x) => x.exercise?.id === recall.key)?.exercise);
      if (recall) {
        assert(
          ls.some(
            (l) =>
              l.speaker === recall.speaker &&
              l.text === recall.prompt.replace('____', recall.answer),
          ),
          'Recall must reuse a voiced line: ' + b.number,
        );
        assert(g, 'Recall grammar exists: ' + recall.key);
        if (!notes.has(skill(g.id)))
          notes.set(skill(g.id), {
            key: skill(g.id),
            kind: 'grammar',
            title: g.title,
            meaning: g.explanation,
            example: recall.prompt.replace('____', recall.answer),
          });
      }
      const afterWords = gs ? base + '-grammar' : base + '-decision';
      make(
        base + '-document',
        'reading',
        b.document.text,
        fallback.length ? base + '-word0' : afterWords,
        {
          caption: b.document.title + ' · прочитайте и сравните с разговором',
          marks: marks(b.document.text),
        },
      );
      for (const [i, { w, p }] of fallback.entries()) {
        const id = base + '-word' + i,
          next = i === fallback.length - 1 ? afterWords : base + '-word' + (i + 1);
        const l =
          taskLines.get(String(b.number) + (b.alternate ? 'b' : '') + '-' + w.id) ??
          taskLines.get(b.number + '-' + w.id);
        assert(l, 'Contextual line required ' + b.number + (b.alternate ? 'b' : '') + ' ' + w.id);
        let prompt = l.text;
        for (const part of l.mask) {
          assert(prompt.includes(part), id + ' ' + part);
          prompt = replaceToken(prompt, part);
        }
        const answer = l.mask.join(' / ');
        task(
          id,
          {
            ...p,
            prompt,
            answer,
            options: [answer, ...p.options.filter((o) => o !== p.answer && o !== answer)],
            caption: l.caption,
          },
          skill(w.id),
          id + '-said',
          l.speaker,
        );
        if (l.mode === 'reading')
          make(id + '-said', 'reading', l.text, next, {
            caption: l.translation,
            marks: marks(l.text),
          });
        else line(id + '-said', l, next);
        notes.get(skill(w.id)).example = l.text;
      }
      if (gs) {
        assert(g, 'No original grammar ' + b.number);
        notes.get(skill(g.id)).example = gs.prompt.replace('____', gs.answer);
        task(base + '-grammar', gs, skill(g.id), base + '-grammar-said', gs.speaker ?? 'A');
        line(
          base + '-grammar-said',
          {
            speaker: gs.speaker ?? 'A',
            text: gs.prompt.replace('____', gs.answer),
            translation: gs.translation,
            emotion: 'neutral',
          },
          base + '-decision',
        );
      }
      // Receptive words are visible on a contextual annotated insert; no artificial
      // speaker recites a dictionary. Each item retains its exact source meaning.
      const seenText = ls.map((l) => l.text).join('\n') + '\n' + b.document.text;
      const unseen = words.filter(
        (w) =>
          w.mode !== 'А' &&
          !findToken(seenText, [
            w.title.split(',')[0].replace(/^(der|die|das) /, ''),
            w.title.split(',')[0],
          ]),
      );
      if (unseen.length) {
        const prior = scenes.find((s) => s.id === base + '-document');
        const target = prior.choices[0].target;
        prior.choices[0].target = base + '-insert';
        const text = unseen.map((w) => w.example.replace(/^[A-Za-zÄÖÜäöüß]+: /, '')).join('\n');
        make(base + '-insert', 'reading', text, target, {
          caption: 'Поле для чтения · дополнительные строки к теме сцены',
          marks: marks(text),
        });
      }
      const next = bi === 0 ? 'u' + blocks[1].number + '-arrival' : 'gate';
      const decision = make(base + '-decision', 'choice', 'Как поступит Артём?', null, {
        phase: 'ticket',
        caption: 'Осознанное решение · языковые ошибки не меняют его',
        choices: b.decisions.map((d, i) => ({
          id: 'choose-' + i,
          label: d.text,
          target: base + '-answer' + i,
          setFlags: {
            [flag(b.number)]: i === 0,
            ...(b.number === 70 ? { 'story.route-f': i === 1 } : {}),
          },
          journalEntry: d.consequence
            .replace(
              /Маршрут [ДБ]: уроки [^.]+\./,
              'Выбран путь ' + (i === 0 ? 'с Эмре.' : 'с Леной.'),
            )
            .replace(/Переход к 79\./, ''),
        })),
      });
      for (const [i, d] of b.decisions.entries()) {
        const old = oldLines.get(
          'langplot.de.a1.de-a1-' +
            String(b.number).padStart(3, '0') +
            (b.alternate ? 'b' : '') +
            '\0answer-' +
            i,
        );
        assert(
          old?.translation && old.source === d.reply,
          'Missing branch translation ' + b.number + ' ' + i,
        );
        const role = ls.filter((l) => l.speaker !== 'A').at(-1)?.speaker ?? 'L';
        line(
          base + '-answer' + i,
          { speaker: role, text: d.reply, translation: old.translation, emotion: 'neutral' },
          base + '-consequence' + i,
        );
        make(base + '-consequence' + i, 'reading', decision.choices[i].journalEntry, next, {
          caption: 'Последствие решения',
        });
      }
      sourceMap.push({
        source: b.number,
        alternate,
        slug,
        firstScene: entry,
        lastScene: base + '-decision',
      });
    }
    // Local consequences are followed by later, independently composable recalls.
    for (const hook of variants.hooks.filter((h) => nums.includes(h.source))) {
      const target = 'u' + hook.source + '-l0',
        id = 'u' + hook.source + '-recall';
      for (const s of scenes)
        for (const c of s.choices) if (c.target === target && s.id !== target) c.target = id;
      currentBg = scenes.find((s) => s.id === target).resourceId;
      branch(id, flag(hook.flag), id + '-yes', id + '-no');
      for (const value of ['yes', 'no'])
        line(
          id + '-' + value,
          {
            speaker: hook.speaker,
            text: hook[value][0],
            translation: hook[value][1],
            emotion: value === 'yes' ? 'warm' : 'neutral',
          },
          target,
          'Персонаж помнит прежний поступок',
        );
    }
    if (number === 38 && !alternate) {
      const normal = scenes.filter((s) => s.id.startsWith('u76-'));
      const originalArrival = normal.find((s) => s.id === 'u76-arrival');
      originalArrival.id = 'u76-office-arrival';
      currentBg = bg('kitchen-night');
      const copyId = (id) => (id.startsWith('u76-') ? id.replace('u76-', 'u76-home-') : id);
      for (const original of normal) {
        const copy = structuredClone(original);
        copy.id = original.id === 'u76-office-arrival' ? 'u76-home-arrival' : copyId(original.id);
        copy.resourceId = currentBg;
        copy.choices = copy.choices.map((c) => ({ ...c, target: copyId(c.target) }));
        if (copy.layout === 'arrival') copy.text = variants.home76.stage;
        if (copy.id === 'u76-home-decision')
          copy.choices[1].label = 'Kein Gespräch. Wir legen auf.';
        if (copy.layout === 'reading' && copy.id.endsWith('-document')) {
          copy.text = 'Wir sprechen zusammen. Kein unterschriebener Auftrag. Kein Transport.';
          copy.caption = 'Запись звонка · два собеседника слышат одно и то же';
        }
        const match = /^u76-l(\d+)(?:-said)?$/.exec(original.id);
        if (match) {
          const [speaker, text, translation] = variants.home76.lines[Number(match[1])];
          if (copy.layout === 'line') {
            copy.text = text;
            delete copy.voiceId;
            copy.marks = marks(text);
            scenes.push(copy);
            const homeKey = voiceKey(names[speaker][0], text),
              homeClip = audio.clips[homeKey];
            if (
              homeClip?.text === text &&
              homeClip.speaker === names[speaker][0] &&
              homeClip.protocol
            )
              copy.voiceId = addResource('voice-' + homeKey, homeClip.path, 'audio');
            support.lines.push({ packageId, sceneId: copy.id, source: text, translation });
            speechBindings.push({
              packageId,
              slug,
              sceneId: copy.id,
              speaker: names[speaker][0],
              text,
              emotion: 'neutral',
              key: voiceKey(names[speaker][0], text),
            });
            continue;
          }
          if (copy.exercise) {
            const answer = copy.choices.find((c) => c.id === copy.exercise.correct).label;
            assert(text.toLowerCase().includes(answer.toLowerCase()), copy.id + ' ' + answer);
            const token = findToken(text, [answer]);
            copy.text = text.replace(token, '____');
          }
        }
        if (copy.layout === 'line') {
          const prior = support.lines.find(
            (l) => l.packageId === packageId && l.sceneId === original.id,
          );
          assert(prior, copy.id);
          support.lines.push({ ...prior, sceneId: copy.id });
          const binding = speechBindings.find(
            (l) => l.packageId === packageId && l.sceneId === original.id,
          );
          speechBindings.push({ ...binding, sceneId: copy.id });
        }
        if (copy.id === 'u76-home-consequence0')
          copy.text =
            'Менеджер слышит обоих друзей. Условия звонка зафиксированы, согласия на поездку нет.';
        if (copy.id === 'u76-home-consequence1')
          copy.text = 'Артём заканчивает звонок. Дальнейшие документы школа получит через полицию.';
        scenes.push(copy);
      }
      branch('u76-arrival', flag(75), 'u76-office-arrival', 'u76-home-arrival');
    }
    const wordTasks = new Map();
    for (const scene of scenes.filter((s) => s.exercise && !s.exercise.skill.includes('.g'))) {
      const canonical = scene.id.replace('u76-home-', 'u76-');
      if (!wordTasks.has(canonical)) wordTasks.set(canonical, wordTasks.size + 1);
    }
    for (const scene of scenes.filter((s) => s.exercise && !s.exercise.skill.includes('.g'))) {
      scene.exercise.number = wordTasks.get(scene.id.replace('u76-home-', 'u76-'));
      scene.exercise.total = wordTasks.size;
    }
    const last = blocks[1];
    // A dictionary example must not reveal an unnamed character through a source attribution.
    for (const note of notes.values())
      if (note.kind === 'word' && note.example)
        note.example = note.example.replace(/^[A-Za-zÄÖÜäöüß]+(?: (?:fragt|sagt))?: /, '');
    make('gate', 'gate', 'Артём проверяет телефон.', 'phone');
    make('phone', 'phone', 'Новое сообщение', null, {
      choices: [{ id: 'finish', label: 'Завершить урок', target: 'end', setFlags: {} }],
    });
    make(
      'end',
      'end',
      number === 55
        ? 'Первый день завершён. Люди и решения остаются в журнале. Следующий курс — уже другая история.'
        : 'Урок завершён. Словарь, подробная грамматика и история решений доступны на странице курса.',
      null,
      { terminal: true },
    );
    const phone = phones.get(String(number) + (alternate ? 'b' : '')) ?? phones.get(String(number));
    assert(phone, slug + ' phone');
    const contact = character(phone.speaker);
    const content = {
      schemaVersion: 4,
      manifest: {
        id: packageId,
        version: '1.0.0',
        title: edits[0].title,
        language: 'de',
        level: 'A1',
        status: 'draft',
        description: 'Первый день · новая редакция · урок ' + number,
      },
      entrySceneId: 'arrival',
      characters: [...characters.values()],
      learningObjectives: [...notes.values()].map((n) => ({ id: n.key, description: n.meaning })),
      resources: [...resources.values()],
      scenes,
      lesson: {
        notes: [...notes.values()],
        gate: 'gate',
        phone: 'phone',
        decisionFlag: flag(last.number),
        contact,
        openings: phone.openings,
        reply: phone.reply,
        carryFlags: Array.from({ length: nums[0] - 1 }, (_, i) => flag(i + 1)).concat(
          'story.route-f',
        ),
        exportFlags: nums.map(flag).concat('story.route-f'),
        initialFlags: {},
        settingVariants: [],
        phoneVariants: [],
        reviewTemplates: [],
        contactRole: ['W', 'V', 'C', 'P', 'D', 'K'].includes(phone.speaker)
          ? 'Служебный чат по текущему обращению'
          : 'Личная переписка после сцены',
        phoneContext:
          'Ты продолжаешь выбранный разговор. Достоверны только твои собственные реплики, выбранное первое сообщение и явно переданные тебе сведения. Спроси Артёма о неизвестных тебе событиях. Этот фрагмент доступен для обсуждения: ' +
          last.document.text +
          '\nНе считай догадки доказательствами. Не знаешь невидимых веток и будущих событий. Не раскрывай происхождение карточки раньше увиденного признания. Языковые упражнения не создают факты сюжета. Уточняй мягко и говори коротко на естественном немецком A1.',
        presentation: {
          location: number === 1 ? 'Аэропорт Франкфурта' : 'Линденфельд',
          time: '2027 год',
          duration: number === 1 ? '10–15 минут, включая вступление' : '10–15 минут',
          finishTitle: number === 55 ? 'Первый день завершён' : 'Продолжение следует',
        },
      },
    };
    content.lesson.reviewTemplates = [
      ...new Map(
        scenes
          .filter((s) => s.exercise)
          .map((s) => [
            s.exercise.skill,
            {
              skill: s.exercise.skill,
              prompt: s.text,
              answer: s.choices.find((c) => c.id === s.exercise.correct).label,
              wrong: reviewWrong(
                s.exercise.skill,
                s.choices.find((c) => c.id === s.exercise.correct).label,
                s.choices.filter((c) => c.id !== s.exercise.correct).map((c) => c.label),
              ),
              feedback: s.exercise.feedback,
              caption: 'Перед сообщением Артём восстанавливает фразу · ' + s.caption,
            },
          ]),
      ).values(),
    ];
    reviewPackages.push({ number, alternate, templates: content.lesson.reviewTemplates });
    if (number >= 36 && number <= 39) content.lesson.initialFlags = { 'story.route-f': alternate };
    content.manifest.version =
      process.argv.find((a) => a.startsWith('--version='))?.slice(10) ?? edition.version;
    const output = 'content/lessons/' + slug + '.json';
    if (edition.published && existsSync(output)) {
      const old = read(output);
      assert(
        old.manifest.version !== content.manifest.version ||
          JSON.stringify(old) === JSON.stringify(content),
        'Published package changed without a new version: ' + slug,
      );
    }
    write(output, content);
    const keys = [...notes.values()].filter((n) => n.kind === 'grammar').map((n) => n.key);
    guide.lessons[slug] = {
      grammarKeys: keys,
      vocabulary: [
        topicNames.get(String(number)) ?? [...new Set(blocks.map((b) => b.topic))].join('; '),
      ],
    };
    const section = catalog.sections[Math.floor((nums[0] - 1) / 10)];
    if (alternate) {
      const entry = section.lessons.find((l) => l.number === number);
      entry.routes = [
        { route: 'D', slug: entry.slug },
        { route: 'F', slug },
      ];
    } else section.lessons.push({ number, slug });
    metrics.push({
      slug,
      source: nums,
      lines: scenes.filter((s) => s.layout === 'line').length,
      active,
      integrated,
      fallback: active - integrated,
      choices: scenes.filter((s) => s.layout === 'choice').length,
      wordSkills: content.lesson.notes.filter((n) => n.kind === 'word').map((n) => n.key),
      grammarSkills: content.lesson.notes.filter((n) => n.kind === 'grammar').map((n) => n.key),
    });
  }
write('content/courses/de-a1-v2-catalog.json', catalog);
write('content/courses/de-a1-v2-language-support.json', support);
write('content/courses/de-a1-v2-study-guide.json', guide);
const reviewBanks = {};
for (const route of ['D', 'F']) {
  const bank = new Map(
    oldBank.map((t) => [
      t.skill,
      {
        ...t,
        wrong: reviewWrong(t.skill, t.answer),
        prompt: t.prompt.replace(/^[^:]+: /, ''),
        caption: 'Повторение из учебного журнала · ' + t.caption.replace(/^Учебный журнал · /, ''),
      },
    ]),
  );
  for (const p of reviewPackages.filter(
    (p) => p.number < 36 || p.number > 39 || p.alternate === (route === 'F'),
  ))
    for (const t of p.templates)
      bank.set(t.skill, {
        ...t,
        caption:
          'Артём восстанавливает запись своего маршрута · ' +
          t.caption.replace(/^Перед сообщением Артём восстанавливает фразу · /, ''),
      });
  assert(bank.size === 906, 'All 842 vocabulary and 64 grammar skills available after finale');
  reviewBanks[route] = [...bank.values()];
}
write('content/courses/de-a1-v2-review.json', reviewBanks);
write('content/editorial/de-a1-v2/source-map.json', sourceMap);
write('.local/german-a1-v2/content-metrics.json', metrics);
write('content/editorial/de-a1-v2/speech-bindings.json', speechBindings);
console.log(
  JSON.stringify({
    lessons: 55,
    packages: metrics.length,
    lines: speechBindings.length,
    active: metrics.reduce((s, m) => s + m.active, 0),
    integrated: metrics.reduce((s, m) => s + m.integrated, 0),
    fallback: metrics.reduce((s, m) => s + m.fallback, 0),
  }),
);
