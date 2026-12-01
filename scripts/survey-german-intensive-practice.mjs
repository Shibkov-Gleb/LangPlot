import { read, write, norm } from './german-intensive-data.mjs';
const report = [];
for (const level of ['a1', 'a2', 'b1']) {
  const dir = 'content/editorial/de-' + level + '-v4/',
    words = read(dir + 'vocabulary.json'),
    units = read(dir + 'units.json'),
    rows = [],
    packages = new Map();
  for (const u of units)
    if (!packages.has(u.slug)) packages.set(u.slug, read('content/lessons/' + u.slug + '.json'));
  const subjects = [...words, ...read(dir + 'notes.json').filter((n) => n.kind === 'grammar')];
  for (const w of subjects) {
    const candidates = [];
    for (const p of packages.values())
      for (const s of p.scenes) {
        if (!s.exercise || s.exercise.skill !== w.key || s.exercise.mode !== 'recall') continue;
        const a = s.choices.find((c) => c.id === s.exercise.correct)?.label,
          model = s.support?.model,
          tr = s.support?.translation;
        if (
          model &&
          tr &&
          /[а-яё]/i.test(tr) &&
          tr !== w.meaning &&
          !/^(Значение|Смысл|Сопоставьте)/.test(tr) &&
          !model.includes('____') &&
          !/\s\/\s/.test(model) &&
          !/[а-яё]/i.test(model)
        )
          candidates.push({
            source: s.id,
            text: model,
            translation: tr,
            answer: a,
            wrong: s.choices.filter(c=>c.id!==s.exercise.correct).map(c=>c.label),
            prompt: s.text,
          });
      }
    rows.push({
      key: w.key,
      title: w.title,
      models: [...new Map(candidates.map((c) => [norm(c.text), c])).values()],
    });
  }
  write(dir + 'practice-candidates.json', rows);
  report.push({
    level,
    found: rows.filter((r) => r.models.length).length,
    missing: rows.filter((r) => !r.models.length).length,
    examples: rows.filter((r) => r.models.length).slice(0, 2),
  });
}
console.log(JSON.stringify(report, null, 2));
