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
const rotate = (list, n) => list.slice(n % list.length).concat(list.slice(0, n % list.length));
const bank = new Map();
for (const word of vocabulary.values()) {
  const topic = word.key.split('.')[1];
  const others = [
    ...new Set(
      [...vocabulary.values()]
        .filter(
          (unit) =>
            unit.key.split('.')[1] === topic &&
            unit.title !== word.title &&
            unit.meaning !== word.meaning,
        )
        .map((unit) => unit.title),
    ),
  ];
  const wrong = rotate(others, Number(word.key.split('.').at(-1))).slice(0, 2);
  assert.equal(wrong.length, 2, word.title);
  bank.set(word.key, {
    skill: word.key,
    prompt: '____',
    answer: word.title,
    wrong,
    feedback: 'Сопоставьте варианты с русским значением.',
    caption: 'Восстановите по смыслу: ' + word.meaning,
  });
}
for (const block of blocks.values()) {
  const key = skill(block.grammarKey);
  if (bank.has(key)) continue;
  const wrong = block.options.filter((option) => option !== block.answer);
  if (wrong.length === 1) wrong.push('Ни один вариант');
  bank.set(key, {
    skill: key,
    prompt: block.prompt.includes('____') ? block.prompt : '____',
    answer: block.answer,
    wrong: wrong.slice(0, 2),
    feedback: block.hint,
    caption: block.prompt.includes('____')
      ? 'Вспомните модель «' + grammar.get(block.grammarKey).title + '».'
      : block.prompt,
  });
}
const settings = {
  airport: 'assets/new-courses/airport.webp',
  courtyard: 'assets/new-courses/courtyard.webp',
  diner: 'assets/first-act/diner.webp',
  cabin: 'assets/last-row/cabin.webp',
  road: 'assets/story/journey.webp',
  stop: 'assets/last-row/arrival.webp',
  workshop: 'assets/first-act/workshop.webp',
  school: 'assets/season/hall.webp',
  house: 'assets/season/family.webp',
  path: 'assets/season/trail.webp',
  yard: 'assets/season/porch.webp',
  depot: 'assets/season/depot.webp',
  dispatch: 'assets/first-act/dispatch.webp',
  post: 'assets/season/lowerpost.webp',
};
const known = {
  Илья: 'ilya',
  Лев: 'lev',
  Мэй: 'mae',
  Нэлл: 'nell',
  Оуэн: 'owen',
  Джо: 'jo',
  Ада: 'ada',
  Рут: 'ruth',
  Анна: 'anna',
  Том: 'tom',
  Эд: 'ed',
  Сайлас: 'silas',
  Роза: 'rosa',
  Вера: 'vera',
  Марта: 'marta',
  Бен: 'ben',
  Дот: 'dot',
  Луис: 'luis',
};
const portraits = {
  ilya: 'assets/last-row/ilya.webp',
  mae: 'assets/first-act/mae.webp',
  jo: 'assets/first-act/jo.webp',
  nell: 'assets/first-act/nell.webp',
  ada: 'assets/first-act/ada.webp',
  ruth: 'assets/first-act/ruth.webp',
  anna: 'assets/season/anna.webp',
  owen: 'assets/last-row/owen.webp',
};
function background(place) {
  const rules = [
    ['airport', /аэропорт|справочное окно|зал ожидания|та же стойка|места ожидания/i],
    ['courtyard', /склад|двор кафе/i],
    ['diner', /кафе|стойка|обед|стол у окна/i],
    ['cabin', /салон|в автобусе/i],
    ['dispatch', /диспетчер|радио|связи/i],
    ['school', /школ|зал|площадка|пункт помощи/i],
    ['workshop', /мастерск|гараж|ремонт/i],
    ['depot', /депо|парк|стоянка/i],
    ['path', /троп|поворот|подход|переход|лес|камен/i],
    ['stop', /останов|ворота|терминал/i],
    ['road', /дорог|шоссе|мост|маршрут/i],
    ['house', /дом|квартир|комнат|кухн/i],
    ['post', /магазин|почта|администрац|пункт/i],
  ];
  return (
    rules.find(([, pattern]) => pattern.test(place))?.[0] ?? (level === 'A1' ? 'yard' : 'courtyard')
  );
}
const prep = new Map([
  [96, 'b1.team'],
  [168, 'b1.route'],
  [180, 'b1.pact'],
  [190, 'b1.pact'],
  [228, 'b1.team'],
  [252, 'b1.route'],
]);
const endings = ['b1.ending.r', 'b1.ending.e', 'b1.ending.s'];
const memoryFlags = {
  24: ['a2.owen-alive', 'a2.owen-injured'],
  132: ['a2.copy'],
  140: ['a2.ada'],
  166: ['a2.families'],
  239: ['a2.public'],
  273: ['a2.nickname'],
};
const speech = {};
const study = {};
const translations = [];
const translated = {
  'Hello.': 'Здравствуйте.',
  'Good afternoon.': 'Добрый день.',
  'Goodbye.': 'До свидания.',
  'Please.': 'Пожалуйста.',
  'Thank you.': 'Спасибо.',
  'You’re welcome.': 'Пожалуйста. (ответ на благодарность)',
  'Thanks a lot.': 'Большое спасибо.',
  'Bye.': 'Пока.',
  'Hello. Thank you.': 'Здравствуйте. Спасибо.',
  'No. Sorry.': 'Нет. Извините.',
  'Yes?': 'Да?',
  'Yes.': 'Да.',
  'Somov?': 'Сомов?',
  'OK.': 'Хорошо.',
  'OK?': 'Всё в порядке?',
  'Welcome.': 'Добро пожаловать.',
  'Of course.': 'Конечно.',
  'Nice to meet you.': 'Приятно познакомиться.',
  'I’m fine, thanks.': 'У меня всё хорошо, спасибо.',
  'How are you?': 'Как дела?',
  'Hello. How are you?': 'Здравствуйте. Как дела?',
  'See you tomorrow.': 'До завтра.',
  'Somov.': 'Сомов.',
  'Surname?': 'Фамилия?',
  'Ilya.': 'Илья.',
  'First name?': 'Имя?',
  'Ilya Somov. Yes.': 'Илья Сомов. Да.',
  'Somov. OK.': 'Сомов. Хорошо.',
  'Email address?': 'Электронная почта?',
  'Phone number. Yes.': 'Номер телефона. Да.',
  'Phone number?': 'Номер телефона?',
  'Russia.': 'Россия.',
  'Country?': 'Страна?',
  'Perm.': 'Пермь.',
  'Place of birth?': 'Место рождения?',
  'Perm. OK.': 'Пермь. Хорошо.',
  'Yes. Russia.': 'Да. Россия.',
  'No. Perm.': 'Нет. Пермь.',
  'Place of birth: Alder Switch?': 'Место рождения — Олдер-Свитч?',
  'First name: Ilya?': 'Имя — Илья?',
  'Perm. Thank you.': 'Пермь. Спасибо.',
  'Of course. Perm.': 'Конечно. Пермь.',
  'No.': 'Нет.',
  'Married?': 'Женаты?',
  'Passport, please.': 'Паспорт, пожалуйста.',
  'Yes. Signature.': 'Да. Подпись.',
  'My name is Ilya.': 'Меня зовут Илья.',
  'Please fill in the form.': 'Заполните бланк, пожалуйста.',
  'Yes. Single.': 'Да. Не женат.',
  'Single?': 'Не женаты?',
  'Thank you, Ilya.': 'Спасибо, Илья.',
  'OK, Ilya.': 'Хорошо, Илья.',
  'The USA. Yes.': 'США. Да.',
  'The USA?': 'США?',
  'Yes. Switzerland.': 'Да. Швейцария.',
  'Switzerland?': 'Швейцария?',
  'No. My name is Ilya.': 'Нет. Меня зовут Илья.',
  'Anna?': 'Анна?',
  'Ilya Somov?': 'Илья Сомов?',
  'Sorry, Ilya.': 'Извини, Илья.',
  'Yes. The USA.': 'Да. США.',
  'Italy.': 'Италия.',
  'Russia. Yes.': 'Россия. Да.',
  'Yes. Italy.': 'Да. Италия.',
  'English. Yes.': 'Английский. Да.',
  'English?': 'Английский?',
  'Yes. Russian.': 'Да. Русский.',
  'Russian?': 'Русский?',
  'I speak a little English.': 'Я немного говорю по-английски.',
  'I come from Russia.': 'Я из России.',
  'Where are you from?': 'Откуда вы?',
  'OK. A little.': 'Хорошо. Немного.',
  'The USA. Alder Switch.': 'США. Олдер-Свитч.',
  'Good night.': 'Спокойной ночи.',
  'My childhood home had birds under the roof.': 'В доме, где я вырос, под крышей жили птицы.',
  'Did you build these when you were young?': 'Ты делал такие в детстве?',
  'No. I used to break things. I have changed.': 'Нет. Раньше я всё ломал. Теперь я изменился.',
  'Take this one next door. Then your soup will be ready.':
    'Отнеси этот в соседнее здание. К тому времени суп будет готов.',
  'Tom has not arrived. I was waiting inside.': 'Том не пришёл. Я ждала внутри.',
  'I watched him leave. He only had to cross the yard.':
    'Я видел, как он вышел. Ему надо было только пересечь двор.',
  'Stay where I can see you.': 'Оставайся там, где я тебя вижу.',
  'I will check next door and come back.': 'Я загляну в соседнее здание и вернусь.',
  'No. That was years ago. Today he said next door.':
    'Нет. Это было много лет назад. Сегодня он сказал, что идёт в соседнее здание.',
  'Is that a recent memory?': 'Это было недавно?',
  'After his father’s death, he worked there most evenings.':
    'После смерти отца он работал там почти каждый вечер.',
  'Perhaps he went to the school.': 'Может, он пошёл в школу.',
  'Never mine. That is my favourite thing about him.':
    'Мою еду — никогда. Это мне в нём больше всего нравится.',
  'Does he often forget a meal?': 'Он часто забывает поесть?',
  'I know who is there today.': 'Я знаю, кто там сегодня.',
  'Yes. She saw the yard before we did.': 'Да. Она видела двор раньше нас.',
  'Give us one place. We will come back afterwards.': 'Назови нам одно место. Потом мы вернёмся.',
  'This is an opportunity to be useful, Ilya.': 'Илья, сейчас ты можешь помочь.',
  'I used to think asking for help meant failure.':
    'Раньше я считал, что попросить помощи — значит признать поражение.',
  'Our goal now is simple. Check the places he knows.':
    'Сейчас у нас простая задача. Проверить места, которые он знает.',
  'We can finish them after we find him.': 'Закончим их, когда найдём его.',
  'His ambition was to make twelve of these before winter.':
    'Он хотел сделать двенадцать таких домиков до зимы.',
  'Ed is there. Go together.': 'Эд там. Идите вместе.',
  'Nell is closing it. She will walk with you.': 'Нэлл закрывает. Она пойдёт с тобой.',
  'You do not have to nod now. Ask again.': 'Тебе больше не нужно кивать. Переспроси.',
  'I used to nod when I was unsure of the English.':
    'Раньше я кивал, когда не был уверен, что понял английский.',
  'Then we should say that we do not know.': 'Тогда нам стоит сказать, что мы не знаем.',
  'I do not know. I heard it in the shop.': 'Не знаю. Я услышал это в магазине.',
  'Who saw him go there?': 'Кто видел, как он туда пошёл?',
  'Someone said he went home.': 'Кто-то сказал, что он пошёл домой.',
  'Ask once. Do not make her feel guilty.':
    'Спроси один раз. Не заставляй её чувствовать себя виноватой.',
  'Come back even if nobody answers.': 'Возвращайся, даже если никто не ответит.',
  'Yes. Let him tell us when he can.': 'Да. Пусть расскажет нам, когда сможет.',
  'Then we should look for him, not explain his life.':
    'Тогда надо искать его. Объяснять за него его жизнь сейчас ни к чему.',
  'Tom left his coat here. He was coming back.':
    'Том оставил здесь пальто. Он собирался вернуться.',
  'People thought I wanted a change. Sometimes I only wanted help.':
    'Люди думали, что я хочу перемен. Иногда мне просто нужна была помощь.',
  'You have told Mom more about it recently.':
    'В последнее время ты больше рассказывал об этом маме.',
  'Moving abroad was a challenge for me.': 'Переехать за границу было для меня непросто.',
  'I will make sure nobody takes it.': 'Я прослежу, чтобы никто его не забрал.',
  'Yes. It will be there if he arrives cold.':
    'Да. Если он вернётся замёрзшим, пальто будет на месте.',
};
const choiceFlag = (n) => prefix + '.decision.' + n;
const write = (path, value) => writeFileSync(path, JSON.stringify(value, null, 2) + '\n');
for (let n = 1; n <= finalNumber; n++) {
  const slug = prefix + '-' + pad(n);
  const packageId = 'langplot.en.' + prefix + '.' + slug;
  const variants = (level === 'B1' && n > 282 ? ['R', 'E', 'S'] : ['']).map((key) =>
    blocks.get(pad(n) + key),
  );
  assert(variants.every(Boolean), slug);
  const epilogue = variants.length > 1;
  const first = variants[0];
  const chars = new Map(),
    resources = new Map(),
    scenes = new Map(),
    objectives = new Map(),
    notes = new Map();
  const connections = new Map(),
    exportFlags = new Set();
  function character(display) {
    const name = display.split(/ — если |, | \(/)[0];
    const key =
      known[name.split(' ')[0]] ??
      'person-' + createHash('sha256').update(name.toLowerCase()).digest('hex').slice(0, 8);
    if (!chars.has(key)) chars.set(key, { id: key, name, knownFacts: [] });
    return key;
  }
  function scene(id, layout, phase, text, target, art, extra = {}) {
    assert(!scenes.has(id), slug + '/' + id);
    const choices = target ? [{ id: 'next-' + id, label: 'Далее', target, setFlags: {} }] : [];
    resources.set(art, { id: art, path: settings[art], mediaType: 'image' });
    scenes.set(id, { id, layout, phase, text, resourceId: art, marks: [], choices, ...extra });
    return id;
  }
  function branch(id, flag, yes, no, art) {
    return scene(id, 'branch', 'dialogue', 'Продолжить', null, art, {
      choices: [yes, no].map((target, i) => ({
        id: id + '-' + i,
        label: 'Продолжить',
        target,
        condition: { flag, equals: i === 0 },
        setFlags: {},
      })),
    });
  }
  function marks(text, current, answer) {
    const normal = (value) => value.replace(/[‘’]/g, "'").toLowerCase();
    const search = normal(text);
    return current.flatMap((note) => {
      const term =
        note.kind === 'grammar'
          ? answer
          : note.title.replace(/ \(.*?\)$/, '').replace(/[.!?]$/, '');
      if (!term || /^[a-z]$/i.test(term) || (note.kind === 'grammar' && !term.includes(' ')))
        return [];
      const word = normal(term);
      const i = search.indexOf(word);
      if (
        i < 0 ||
        /[a-z0-9]/i.test(search[i - 1] ?? '') ||
        /[a-z0-9]/i.test(search[i + word.length] ?? '')
      )
        return [];
      return [{ text: text.slice(i, i + word.length), note: note.key }];
    });
  }
  function line(id, speaker, text, target, art, marks = [], caption) {
    const speakerId = character(speaker);
    const voice = createHash('sha256')
      .update(prefix + '\0' + text)
      .digest('hex')
      .slice(0, 24);
    speech[voice] = text;
    const voiceId = 'voice-' + voice;
    resources.set(voiceId, {
      id: voiceId,
      path: 'assets/voices/en-' + prefix + '/' + voice + '.mp3',
      mediaType: 'audio',
    });
    let portraitId;
    if (portraits[speakerId] && level === 'B1') {
      portraitId = 'portrait-' + speakerId;
      resources.set(portraitId, { id: portraitId, path: portraits[speakerId], mediaType: 'image' });
    }
    const previous = priorTranslations.get(packageId + '\0' + id);
    const translation = previous?.source === text ? previous.translation : translated[text];
    if (translation) translations.push({ packageId, sceneId: id, source: text, translation });
    return scene(id, 'line', 'dialogue', text, target, art, {
      speakerId,
      voiceId,
      portraitId,
      marks,
      caption,
    });
  }
  function task(id, data, target, art, review, position, total, phase = 'practice') {
    objectives.set(data.skill, {
      id: data.skill,
      description: notes.get(data.skill)?.title ?? data.skill,
    });
    const options = rotate([data.answer, ...data.wrong], n + position);
    return scene(id, 'task', phase, data.prompt, target, art, {
      caption: data.caption,
      objectiveIds: [data.skill],
      exercise: {
        skill: data.skill,
        correct: 'answer-' + options.indexOf(data.answer),
        feedback: data.feedback,
        review,
        number: position,
        total,
      },
      choices: options.map((label, i) => ({
        id: 'answer-' + i,
        label,
        target: label === data.answer ? target : id,
        setFlags: {},
      })),
    });
  }
  for (const block of variants) {
    const tag = block.ending.toLowerCase();
    const pre = tag ? tag + '-' : '';
    const art = background(block.place);
    const rule = grammar.get(block.grammarKey);
    const gnote = {
      key: skill(block.grammarKey),
      kind: 'grammar',
      title: rule.title,
      meaning: block.rule,
      example: block.prompt.includes('____')
        ? block.prompt.replace('____', block.answer)
        : block.model,
    };
    notes.set(gnote.key, gnote);
    const wordKeys = [...new Set([...block.newWords, ...block.returns])];
    const words = wordKeys.map((key) => {
      assert(vocabulary.has(key), slug + '/' + key);
      return vocabulary.get(key);
    });
    words.forEach((note) => notes.set(note.key, note));
    const hero =
      level === 'A1'
        ? 'Илья'
        : tag === 's' && n === 287
          ? 'Анна'
          : tag === 's' && n === 288
            ? 'Мэй'
            : 'Лев';
    const contactName = block.contact.split('. ')[0].replace(/\.$/, '').split(', ')[0];
    const contact = character(contactName);
    const context =
      hero +
      ' отвечает по известным фактам. ' +
      block.contact +
      ' Учебная цель: ' +
      block.ownPrompt;
    const role =
      level === 'A1' && /лицом к лицу|личный разговор|прямом разговоре/i.test(block.contact)
        ? 'Личный разговор'
        : 'Короткий контакт';
    const contactInfo = {
      contact,
      role,
      context,
      openings: block.openings,
      reply: level === 'A1' ? 'Thank you.' : 'Thank you. I hear you.',
    };
    connections.set(tag, {
      ...contactInfo,
      art,
      place: block.place,
      time: block.time,
      wrap: block.wrap,
    });
    const startId = pre + 'arrival';
    const grammarId = pre + 'grammar';
    let next = grammarId;
    for (let i = block.cast.length - 1; i >= 0; i--) {
      const person = block.cast[i];
      const check = / — если (TEAM|ROUTE|PACT)=false$/.exec(person.speaker);
      if (check) {
        const yes = block.cast[i - 1];
        const yesId = line(
          pre + 'confirmed-' + i,
          yes.speaker,
          yes.text,
          next,
          art,
          marks(yes.text, words, block.answer),
        );
        const noId = line(
          pre + 'missing-' + i,
          person.speaker,
          person.text,
          next,
          art,
          marks(person.text, words, block.answer),
        );
        next = branch(pre + 'test-' + i, 'b1.' + check[1].toLowerCase(), yesId, noId, art);
        i--;
      } else {
        next = line(
          pre + 'line-' + (i + 1),
          person.speaker,
          person.text,
          next,
          art,
          marks(person.text, [...words, gnote], block.answer),
          i === 0 ? block.listening : undefined,
        );
      }
    }
    const previous = blocks.get(pad(n - 1) + block.ending);
    if (
      previous?.decisions.every((decision) => /^В \d+ |^Лев |^Илья /.test(decision.consequence))
    ) {
      const [yes, no] = previous.decisions.slice(0, 2).map((decision, i) =>
        scene(
          pre + 'previous-' + i,
          'reading',
          'dialogue',
          decision.consequence.replace(/^В \d+[A-Z]? /, '').replace(/^./u, (x) => x.toUpperCase()),
          next,
          art,
        ),
      );
      const previousChoice = branch(pre + 'previous-choice', choiceFlag(n - 1), yes, no, art);
      next = branch(
        pre + 'previous-known',
        'known.' + choiceFlag(n - 1),
        previousChoice,
        next,
        art,
      );
    }
    let stage = block.stage;
    if (level === 'B1' && n === 282)
      stage =
        'У внутренней двери появляется Илья. Мэй просит Льва назвать решение и убедиться, что он понимает его цену.';
    if (level === 'B1' && n === 276)
      stage = 'На наружной площадке Мэй и Нэлл сверяют, что группа успела подготовить.';
    if (level === 'B1' && n === 287 && tag === 's')
      stage =
        'Лев пытается освободиться и отойти. Нэлл и Мэй остаются у наружной стороны и слышат его голос.';
    scene(startId, 'arrival', 'arrival', stage, next, art, {
      caption: 'На слух: ' + block.listening,
    });
    if (epilogue) endings.forEach((key) => exportFlags.add(key));
    const own = pre + 'your-answer';
    const wordBank = pre + 'words';
    task(
      grammarId,
      {
        skill: gnote.key,
        prompt: block.prompt,
        answer: block.answer,
        wrong: block.options.filter((o) => o !== block.answer),
        feedback: block.hint,
        caption: 'Модель «' + rule.title + '»',
      },
      wordKeys.length ? wordBank : own,
      art,
      false,
      1,
      1,
      'grammar',
    );
    if (wordKeys.length) {
      const fresh = block.newWords.map((key) => vocabulary.get(key));
      scene(
        wordBank,
        'reading',
        'reading',
        fresh.length
          ? fresh.map((word) => word.title).join('\n')
          : 'Восстановите лексику по русскому значению.',
        pre + 'word-1',
        art,
        {
          caption: fresh.length
            ? 'Нажмите на слово, чтобы увидеть перевод.'
            : 'Закрепление лексики',
          marks: fresh.map((word) => ({ text: word.title, note: word.key })),
        },
      );
      wordKeys.forEach((key, i) =>
        task(
          pre + 'word-' + (i + 1),
          bank.get(skill(key)),
          i + 1 < wordKeys.length ? pre + 'word-' + (i + 2) : own,
          art,
          !block.newWords.includes(key),
          i + 1,
          wordKeys.length,
        ),
      );
    }
    scene(
      own,
      'reading',
      'practice',
      [block.ownPrompt, ...block.writing].join('\n\n'),
      pre + 'answer-sample',
      art,
      { caption: 'Сформулируйте свой ответ. На следующем экране — один из возможных образцов.' },
    );
    const decisionId = pre + 'decision';
    let choiceEntry = decisionId;
    if (level === 'B1' && n === 282) {
      const yes = scene(
        'rescue-ready',
        'reading',
        'dialogue',
        'Помощники, боковой подход и договорённость подтверждены.',
        decisionId,
        art,
      );
      scenes.get(yes).choices[0].setFlags['b1.can-rescue'] = true;
      const no = scene(
        'rescue-unready',
        'reading',
        'dialogue',
        'Совместная попытка спасения пока не подготовлена.',
        decisionId,
        art,
      );
      const pact = branch('test-pact', 'b1.pact', yes, no, art);
      const route = branch('test-route', 'b1.route', pact, no, art);
      choiceEntry = branch('test-team', 'b1.team', route, no, art);
    }
    scene(pre + 'answer-sample', 'reading', 'practice', block.model, choiceEntry, art, {
      caption: 'Сравните с образцом и произнесите свою фразу ещё раз.',
    });
    let responseExit = 'gate';
    if (block.memory) {
      const keys = memoryFlags[n];
      const memory = [];
      for (let i = 0; i < block.memory.length; i += 2) {
        assert(block.memory[i + 1], slug + ' invalid memory');
        memory.push(
          scene('memory-' + i, 'reading', 'dialogue', block.memory[i + 1], 'gate', art, {
            caption: block.memory[i],
          }),
        );
      }
      const yes =
        keys.length === 2 ? branch('memory-injury', keys[1], memory[1], memory[0], art) : memory[0];
      responseExit = branch('memory-a2', keys[0], yes, memory.at(-1), art);
    }
    const choices = block.decisions.map((decision, i) => {
      const setFlags = { [choiceFlag(n)]: i === 0 };
      if (level === 'B1' && prep.has(n) && (i === 0 || [96, 168, 180].includes(n))) {
        setFlags[prep.get(n)] = i === 0;
        exportFlags.add(prep.get(n));
      }
      if (level === 'B1' && n === 282) {
        endings.forEach((key, index) => (setFlags[key] = i === index));
        endings.forEach((key) => exportFlags.add(key));
      }
      const special = /^(?:TEAM|ROUTE|PACT|ДОСТУПНО|Доступно)/.test(decision.consequence);
      const journalEntry =
        special || decision.consequence.length > 500 ? decision.text : decision.consequence;
      const target = line(
        pre + 'response-' + i,
        contactName,
        decision.response,
        responseExit,
        art,
        marks(decision.response, words, block.answer),
      );
      return {
        id: 'choose-' + pre + decision.letter.toLowerCase(),
        label: decision.text,
        target,
        setFlags,
        journalEntry,
        ...(level === 'B1' && n === 282 && i === 0
          ? { condition: { flag: 'b1.can-rescue', equals: true } }
          : {}),
      };
    });
    scene(
      decisionId,
      'choice',
      'ticket',
      level === 'B1' && n === 282
        ? 'Эвакуировать людей, попытаться вернуть Илью или остаться у перехода с риском для жизни.'
        : 'Как поступит ' + hero + '?',
      null,
      art,
      { choices },
    );
  }
  const main = connections.get(epilogue ? 'e' : '');
  const { art } = main;
  let entrySceneId = 'arrival';
  let finish = 'end';
  if (epilogue) {
    const route = branch('route-r', 'b1.ending.r', 'r-arrival', 'e-arrival', art);
    const opening = branch('route-s', 'b1.ending.s', 's-arrival', route, art);
    entrySceneId = scene(
      'arrival',
      'arrival',
      'arrival',
      'Продолжите выбранную развязку.',
      opening,
      art,
    );
    for (const [tag, part] of connections)
      scene('finish-' + tag, 'reading', 'dialogue', part.wrap, 'end', part.art);
    finish = branch(
      'finish-route',
      'b1.ending.s',
      'finish-s',
      branch('finish-r-check', 'b1.ending.r', 'finish-r', 'finish-e', art),
      art,
    );
  }
  scene('gate', 'gate', 'practice', 'Повторение', 'phone', art);
  scene('phone', 'phone', 'phone', 'Ответьте собеседнику.', finish, art, {
    speakerId: main.contact,
  });
  scenes.get('phone').choices[0].id = 'finish';
  scene('end', 'end', 'end', epilogue ? 'Урок завершён.' : first.wrap, null, art, {
    terminal: true,
  });
  const baseFlags = n > 1 ? [choiceFlag(n - 1)] : [];
  const carryFlags =
    level === 'B1' ? [...baseFlags, ...new Set(prep.values()), ...endings] : baseFlags;
  const phoneVariants = epilogue
    ? ['r', 's'].map((tag) => {
        const { contact, role, context, openings, reply } = connections.get(tag);
        return {
          when: { flag: 'b1.ending.' + tag, equals: true },
          contact,
          role,
          context,
          openings,
          reply,
        };
      })
    : [];
  const title = epilogue ? 'Эпилог · Часть ' + (n - 282) : first.title;
  // Keep arrival first, so review scenes can use their lesson's backdrop.
  const all = [
    scenes.get(entrySceneId),
    ...[...scenes.values()].filter((value) => value.id !== entrySceneId),
  ];
  write('content/lessons/' + slug + '.json', {
    schemaVersion: 4,
    manifest: {
      id: packageId,
      version: '1.0.0',
      title,
      language: 'en',
      level,
      status: 'draft',
      description: courseTitle + ' · Урок ' + n,
    },
    entrySceneId,
    characters: [...chars.values()],
    resources: [...resources.values()],
    learningObjectives: [...objectives.values()],
    scenes: all,
    lesson: {
      notes: [...notes.values()],
      gate: 'gate',
      phone: 'phone',
      decisionFlag: choiceFlag(n),
      carryFlags,
      contact: main.contact,
      contactRole: main.role,
      phoneContext: main.context,
      reply: main.reply,
      openings: main.openings,
      initialFlags: {},
      exportFlags: [...exportFlags],
      settingVariants: [],
      reviewTemplates: [],
      phoneVariants,
      presentation: {
        location: main.place,
        time: main.time,
        duration: first.duration,
        finishTitle: n === finalNumber ? 'Курс завершён' : 'Урок завершён',
      },
    },
  });
  const topics = variants.flatMap((block) =>
    block.vocabularyTopic
      ? [groups.get(block.vocabularyTopic)]
      : block.returns.map((key) => 'Повторение · ' + groups.get(key.split('.')[0])),
  );
  assert(
    topics.every((topic) => typeof topic === 'string' && !topic.includes('undefined')),
    slug,
  );
  study[slug] = {
    grammarKeys: [...new Set(variants.map((block) => skill(block.grammarKey)))],
    vocabulary: [...new Set(topics.length ? topics : ['Повторение · Приветствие и вежливость'])],
  };
  sections[Math.floor((n - 1) / chapterSize)].lessons.push({ number: n, slug });
}
mkdirSync(staging, { recursive: true });
write(staging + '/' + level + '-guide-input.json', {
  grammar: Object.fromEntries(grammar),
  lessons: study,
});
write(staging + '/' + level + '-catalog.json', {
  language: 'en',
  level,
  title: courseTitle,
  sections,
});
write(staging + '/' + level + '-speech.json', speech);
write('content/courses/en-' + prefix + '-review.json', [...bank.values()]);
write(supportPath, {
  schemaVersion: 1,
  language: 'en',
  level,
  lines: translations,
  vocabulary: priorSupport.vocabulary,
});
console.log(
  level,
  blocks.size,
  'variants,',
  vocabulary.size,
  'vocabulary units,',
  Object.keys(speech).length,
  'recordings',
);
