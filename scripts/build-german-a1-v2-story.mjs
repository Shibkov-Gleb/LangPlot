import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const read = (p) => JSON.parse(readFileSync(p, 'utf8'));
const atlas = read('content/editorial/de-a1-v2/world.json');
const notes = new Map(
  readFileSync('content/editorial/de-a1-v2/chapters.txt', 'utf8')
    .split(/\r?\n/)
    .filter((l) => l && !l.startsWith('#'))
    .map((l) => {
      const [n, goal, recap] = l.split('|');
      return [n, { goal, recap }];
    }),
);
const catalog = read('content/courses/de-a1-v2-catalog.json');
const packages = catalog.sections.flatMap((s) =>
  s.lessons.flatMap((l) =>
    (l.routes ?? [l]).map((r) => read('content/lessons/' + r.slug + '.json')),
  ),
);
const src = (p, s) => ({ packageId: p.manifest.id, sceneId: s.id, text: s.text });
for (const p of packages) {
  const id = p.manifest.id.split('-').at(-1),
    number = String(Number(id.replace('b', ''))) + (id.endsWith('b') ? 'b' : '');
  const n = notes.get(number) ?? notes.get(number.replace('b', ''));
  assert(n, number);
  atlas.chapters.push({
    packageId: p.manifest.id,
    ...n,
    sources: [
      src(
        p,
        p.scenes.find((s) => s.terminal),
      ),
    ],
  });
}
function find(n, text, speaker) {
  const p = packages.find((p) =>
    p.manifest.id.endsWith('-' + String(Math.ceil(n / 2)).padStart(3, '0')),
  );
  const s = p.scenes.find(
    (s) =>
      s.id.startsWith('u' + n + '-') &&
      s.layout === 'line' &&
      s.text === text &&
      (!speaker || s.speakerId === speaker),
  );
  assert(s, n + ' ' + text);
  return src(p, s);
}
function evidence(id, kind, text, characters, sources, extra = {}) {
  atlas.discoveries.push({
    id,
    kind,
    text,
    characters,
    sources,
    resolves: [],
    context: false,
    updates: [],
    ...extra,
  });
}
evidence(
  'first-name',
  'question',
  'Откуда женщина в аэропорту знает имя Артёма?',
  ['artjom', 'mara'],
  [find(1, 'Hallo, Artjom.', 'mara')],
);
evidence(
  'same-cards',
  'observation',
  'Новая карточка имеет тот же номер, что и потёртая старая.',
  ['artjom', 'sofia'],
  [find(14, 'Beide Karten: null, vier, zwei, sieben.', 'emre')],
);
evidence(
  'no-consent',
  'observation',
  'В бланке есть имя Артёма, но не его настоящее согласие. София не принимает чужую отметку за ответ.',
  ['artjom', 'sofia'],
  [find(12, 'Ich sage nicht ja.', 'artjom')],
);
evidence(
  'night-kitchen',
  'testimony',
  'Эмре плохо спит и связывает тревогу с деньгами. Сумму он пока не называет.',
  ['emre'],
  [find(46, 'Ich weiß. Es ist wegen des Geldes.', 'emre')],
);
evidence(
  'clock-message',
  'question',
  'Как связаны пропавшая минута и сообщение, которое София ещё не писала?',
  ['sofia', 'artjom'],
  [find(48, 'Du liest richtig. Ich sehe es auch.', 'sofia')],
);
evidence(
  'emre-debt',
  'testimony',
  'Эмре признаёт долг перед школой и чужую квитанцию. Помощь не отменяет его объяснений.',
  ['emre'],
  [find(54, 'Ja. Und der Zahlungsbeleg ist nicht von mir.', 'emre')],
);
evidence(
  'mara-name',
  'testimony',
  'Женщину из аэропорта зовут Мара. Она просит не ехать с Nordweg.',
  ['mara'],
  [find(59, 'Sie sind Mara?', 'artjom'), find(59, 'Ja.', 'mara')],
  {
    updates: [
      {
        character: 'mara',
        name: 'Мара',
        role: 'Предупреждает о поездке Nordweg',
        description:
          'Знает имя Артёма и принесла старую карточку. Замечает второй выход, но может и терпеливо ждать. Отвечает лишь на часть вопросов; право не доверять ей остаётся у Артёма.',
      },
    ],
  },
);
evidence(
  'ink-question',
  'question',
  'Почему на старой карточке уже стёрта точка, которую Лена только что поставила на новой?',
  ['lena', 'mara', 'artjom'],
  [find(62, 'Der Punkt ist genau hier. Auf beiden Karten.', 'artjom')],
);
evidence(
  'sofia-missing',
  'observation',
  'София не пришла на приём. Поиск начат; автор сообщения с её телефона пока не установлен.',
  ['sofia'],
  [find(88, 'Die Nummer ist ihre. Der Text klingt anders.', 'emre')],
);
evidence(
  'rescue',
  'observation',
  'София помогла открыть дверь запиской об устройстве замка. Она вышла с полицией.',
  ['sofia', 'policewoman'],
  [find(99, 'Erst sitzen. Dann sprechen.', 'sofia')],
);
evidence(
  'sofia-account',
  'testimony',
  'София признаёт подложные списки ради денег школы. Перевод Артёма она не разрешала. Спасение не отменяет проверки.',
  ['sofia'],
  [
    find(100, 'Ich habe falsche Namen in die Liste geschrieben.', 'sofia'),
    find(100, 'Ja. Aber deinen Wechsel habe ich nicht erlaubt.', 'sofia'),
  ],
);
evidence(
  'other-time',
  'testimony',
  'Мара подтверждает, что пришла из другого времени. Она знает только свой путь; будущие решения Артёма не предписаны.',
  ['mara', 'artjom', 'lena'],
  [
    find(103, 'Du kommst aus einer anderen Zeit?', 'artjom'),
    find(103, 'Ja.', 'mara'),
    find(103, 'Nein. Nur wenig. Und nicht alles bleibt gleich.', 'mara'),
  ],
  {
    resolves: ['first-name'],
    updates: [
      {
        character: 'mara',
        role: 'Путешественница из другого времени',
        description:
          'Вернулась через переход и подтвердила происхождение старой карточки. Не знает всех возможных событий и признаёт собственные неверные поступки. О её заказчиках и личной цели известно не всё.',
      },
    ],
  },
);
evidence(
  'not-fixed',
  'question',
  'Кому нужен определённый учебный путь Артёма и зачем Мара помогает ему?',
  ['mara', 'artjom'],
  [find(104, 'Ja. Du darfst auch mir nein sagen.', 'mara')],
);
evidence(
  'sofia-correction',
  'observation',
  'София сама исправляет ложную строку и передаёт обязанности на время проверки. Отношения можно продолжить без немедленного прощения.',
  ['sofia'],
  [find(107, 'Du musst deshalb nicht alles gut finden.', 'sofia')],
);
evidence(
  'next-day',
  'observation',
  'Артём записался на приём сам и идёт на следующий курс. Новая фотография Мары оставляет вопрос о другом дворе.',
  ['artjom', 'lena', 'emre'],
  [find(110, 'Heute sage ich meinen Namen zuerst.', 'artjom')],
);
writeFileSync('content/courses/de-a1-v2-story.json', JSON.stringify(atlas, null, 2) + '\n');
console.log(
  JSON.stringify({
    chapters: atlas.chapters.length,
    discoveries: atlas.discoveries.length,
    characters: atlas.characters.length,
    prologue: atlas.prologue.length,
  }),
);
