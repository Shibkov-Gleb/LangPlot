import { readFileSync, writeFileSync } from 'node:fs';
const read = (path) => JSON.parse(readFileSync(path, 'utf8'));
const catalog = read('content/courses/catalog.json');
const actor = (voice, gender, direction, language) => ({
  voice,
  gender,
  direction,
  ...(language ? { language } : {}),
});
const german = {
  Артём: actor(
    'de-de-assistant-8',
    'male',
    'Artjom, an attentive young adult man. Curious, restrained and sincere; never caricature a foreign accent.',
  ),
  Лена: actor(
    'de-de-assistant-12',
    'female',
    'Lena, an adult woman and practical engineer. Precise, concise, quietly warm.',
  ),
  Мара: actor(
    'de-de-storyteller-6',
    'female',
    'Mara, an adult woman. Low, composed, observant and guarded; express tension with restraint.',
  ),
  Михаил: actor(
    'de-de-advisor-9',
    'male',
    'Michail, an adult male physicist. Thoughtful, reflective, careful about what he promises.',
  ),
  София: actor(
    'de-de-assistant-4',
    'female',
    'Sofia, an adult woman. Approachable, perceptive, calm and lightly humorous.',
  ),
  Эмре: actor(
    'de-de-csagent-6',
    'male',
    'Emre, a young adult man. Friendly, direct, lively without rushing.',
  ),
  Ян: actor(
    'de-de-assistant-10',
    'male',
    'Jan, an adult man. Inquisitive and candid, with natural everyday intonation.',
  ),
  Нора: actor(
    'de-de-storyteller-1',
    'female',
    'Nora, an adult woman. Clear, observant, thoughtful and quietly determined.',
  ),
  Конрад: actor(
    'de-de-advisor-11',
    'male',
    'Konrad, a mature man. Controlled authority, deliberate wording, restrained emotion.',
  ),
  Эва: actor(
    'de-de-advisor-1',
    'female',
    'Eva, an adult woman. Steady professional authority with careful human concern.',
  ),
  Роберт: actor(
    'de-de-storyteller-3',
    'male',
    'Robert, a mature man. Grounded, measured, approachable but cautious.',
  ),
};
const spanish = {
  Никита: actor(
    'es-es-training-9',
    'male',
    'Nikita, a 24-year-old man. Curious, sincere and attentive. Clear native pronunciation, no exaggerated learner accent.',
    'Spanish (Spain)',
  ),
  Инес: actor(
    'es-es-commercial-3',
    'female',
    'Inés, an adult female art restorer. Precise, practical, warm, occasionally dry. Natural dialogue, never an advertising delivery.',
    'Spanish (Spain)',
  ),
  Денис: actor(
    'es-es-training-11',
    'male',
    'Denis, an adult man. Familiar warmth, understated anxiety, thoughtful pauses.',
    'Spanish (Spain)',
  ),
  Пилар: actor(
    'es-es-csagent-6',
    'female',
    'Pilar, a 61-year-old woman. Grounded, practical, unhurried; warm but protective of her secrets.',
    'Spanish (Spain)',
  ),
  Бруно: actor(
    'es-es-techagent-4',
    'male',
    'Bruno, a 44-year-old man. Low, grounded and guarded, with occasional genuine warmth.',
    'Spanish (Spain)',
  ),
  Видаль: actor(
    'es-es-podcaster-7',
    'male',
    'Vidal, a mature man. Polished authority, controlled assurance; never a theatrical villain.',
    'Spanish (Spain)',
  ),
  Лусия: actor(
    'es-419-advisor-6',
    'female',
    'Lucía, an adult woman in Veracruz. Observant, clear, direct, approachable.',
    'Spanish (Mexico)',
  ),
  Матео: actor(
    'es-419-tutor-5',
    'male',
    'Mateo, an adult man in Veracruz. Natural, relaxed, attentive; tension remains understated.',
    'Spanish (Mexico)',
  ),
  Палома: actor(
    'es-419-training-8',
    'female',
    'Paloma, a 38-year-old female expedition leader in Peru. Practical, composed, decisive, with clear neutral Latin American pronunciation.',
    'Spanish (Latin America)',
  ),
  Эстебан: actor(
    'es-419-csagent-9',
    'male',
    'Esteban, a 56-year-old male archivist. Reflective, precise, careful; clear neutral Latin American pronunciation.',
    'Spanish (Latin America)',
  ),
  Марина: actor(
    'es-es-tutor-12',
    'female',
    'Marina, an adult woman on an archived recording. Intimate, thoughtful, audible; no added radio or tape effects.',
    'Spanish (Spain)',
  ),
};
const femaleRoles = new Set([
  'Сотрудница',
  'Продавщица',
  'Полицейская',
  'Соседка',
  'Женщина',
  'Помощница',
]);
const maleRoles = new Set([
  'Незнакомец',
  'Официант',
  'Продавец',
  'Сотрудник',
  'Водитель',
  'Администратор',
  'Представитель',
  'Мальчик',
  'Неизвестный',
  'Следователь',
  'Пассажир',
  'Свидетель',
  'Специалист',
  'Мастер',
  'Прохожий',
  'Врач',
  'Работодатель',
  'Организатор',
  'Сосед',
  'Мужчина',
  'Житель',
  'Получатель',
  'Кладовщик',
  'Посредник',
  'Кассир',
  'Работник',
  'Помощник',
  'Хозяин',
  'Исполнитель снаружи',
]);
for (const c of catalog.filter((c) => ['de', 'es'].includes(c.language))) {
  const code = c.language + '-' + c.level.toLowerCase();
  const language =
    c.language === 'de'
      ? 'German (Germany)'
      : c.level === 'A1'
        ? 'Spanish (Spain)'
        : 'Spanish (Latin America)';
  const pace = {
    A1: 'Slow, clearly articulated conversational pace, about 95 to 110 words per minute. Keep words connected naturally. Leave short natural pauses between sentences.',
    A2: 'Measured, clearly articulated conversational pace, about 115 to 130 words per minute. Preserve normal word stress and natural phrasing.',
    B1: 'Natural clear conversational pace, about 130 to 145 words per minute. Preserve idiomatic phrasing without rushing.',
  }[c.level];
  const reader =
    c.language === 'de'
      ? actor(
          'de-de-storyteller-1',
          'female',
          'Neutral educational reader. Read vocabulary, grammar examples and written evidence clearly. Do not add explanations.',
        )
      : c.level === 'A1'
        ? actor(
            'es-es-training-12',
            'female',
            'Neutral educational reader. Clearly read vocabulary, grammar models and written evidence; no extra explanation.',
          )
        : actor(
            'es-419-advisor-6',
            'female',
            'Neutral educational reader. Clear Latin American Spanish for vocabulary, grammar models and written evidence. Do not add explanations.',
          );
  const voices = { reader: { ...reader, name: 'Учебный диктор' } };
  const slugs = c.sections.flatMap((s) =>
    s.lessons.flatMap((l) => (l.routes ?? [l]).map((r) => r.slug)),
  );
  for (const slug of slugs) {
    const p = read('content/lessons/' + slug + '.json');
    for (const person of p.characters) {
      if (!p.scenes.some((s) => s.layout === 'line' && s.speakerId === person.id)) continue;
      const name = person.name;
      const base = c.language === 'de' ? german : spanish;
      const alias = Object.keys(base).find(
        (key) =>
          name.includes(key) ||
          (key === 'Никита' && name.includes('Никиты')) ||
          (key === 'Лена' && name.includes('Лены')) ||
          (key === 'Денис' && name.includes('Дениса')) ||
          (key === 'Марина' && name.includes('Марины')) ||
          (key === 'Лусия' && name.includes('Лусии')),
      );
      let profile = alias
        ? base[alias]
        : name === 'Игрок'
          ? base[c.language === 'de' ? 'Артём' : 'Никита']
          : undefined;
      if (!profile && /Языковая практика|Личный учебный журнал|^Запись$|^Радио$/.test(name))
        profile = reader;
      if (!profile && (femaleRoles.has(name) || maleRoles.has(name))) {
        const female = femaleRoles.has(name);
        const voice =
          c.language === 'de'
            ? female
              ? 'de-de-csagent-4'
              : 'de-de-csagent-1'
            : c.level === 'A1'
              ? female
                ? 'es-es-csagent-5'
                : 'es-es-csagent-3'
              : female
                ? 'es-419-advisor-6'
                : 'es-419-tutor-4';
        profile = actor(
          voice,
          female ? 'female' : 'male',
          'A supporting ' +
            (female ? 'adult woman' : 'adult man') +
            ' in an everyday conversation. Clear, grounded, natural delivery.',
        );
      }
      if (!profile) throw Error(code + ': assign a voice to ' + name + ' (' + person.id + ')');
      if (c.language === 'de' && alias === 'Артём')
        profile = {
          ...profile,
          direction:
            profile.direction +
            ' Age in this chapter: ' +
            { A1: 19, A2: 30, B1: 34 }[c.level] +
            '.',
        };
      if (/Старший Михаил/.test(name))
        profile = {
          ...profile,
          direction:
            profile.direction +
            ' An older version of the same man; keep the vocal identity, slightly more mature.',
        };
      if (/Архив|запись|Запись|Сохранённ/.test(name))
        profile = {
          ...profile,
          direction:
            profile.direction +
            ' An archived recording of this same person. Keep the same voice, no sound effects.',
        };
      voices[person.id] = { ...profile, name };
    }
  }
  for (const profile of Object.values(voices))
    profile.direction +=
      ' ' +
      pace +
      ' Read exactly the supplied text. No introduction, music, effects, or reading of instructions.';
  const out = { model: 'gemini-3.8-flash-tts', language, level: c.level, voices };
  writeFileSync('content/courses/' + code + '-voices.json', JSON.stringify(out, null, 2) + '\n');
  console.log(code, Object.keys(voices).length, 'voice profiles');
}
