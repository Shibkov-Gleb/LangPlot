import fs from 'node:fs';
import { read, write, lemma } from './german-intensive-data.mjs';
const prior = new Set(),
  report = [],
  idioms = new Set([
    'Wie geht es dir?',
    'Mir geht es gut, danke.',
    'Freut mich.',
    'Bis morgen.',
    'Gute Besserung!',
    'Guten Appetit!',
    'Es tut mir leid.',
    'Viel Glück!',
    'Herzlichen Glückwunsch!',
    'Frohe Weihnachten!',
    'Guten Rutsch!',
    'Alles Gute!',
    'Alles Gute zum Geburtstag!',
    'Schönes Wochenende!',
  ]);
for (const level of ['a1', 'a2', 'b1']) {
  const dir = 'content/editorial/de-' + level + '-v4/',
    words = read(dir + 'vocabulary.json'),
    seen = new Set(),
    changes = [];
  for (const w of words) {
    let reason;
    const root = lemma(w.title);
    if (prior.has(root) || seen.has(root))
      reason = 'Уже введённая лексема; повторение, а не новое слово';
    if (/[.?!]$/.test(w.title.trim()) && !idioms.has(w.title.trim()))
      reason = 'Учебная модель предложения, не отдельная новая лексема';
    if (
      level === 'a1' &&
      /^de\.a1\.v31\./.test(w.key) &&
      !['de.a1.v31.14', 'de.a1.v31.15', 'de.a1.v31.23', 'de.a1.v31.24'].includes(w.key)
    )
      reason = 'Грамматическая форма или рамка, не новое слово';
    w.novel = !reason;
    if (reason) changes.push({ key: w.key, title: w.title, reason });
    seen.add(root);
  }
  write(dir + 'vocabulary.json', words);
  for (const k of seen) prior.add(k);
  const supplemental = dir + 'supplements.json';
  if (fs.existsSync(supplemental)) for (const w of read(supplemental)) prior.add(lemma(w.title));
  report.push({
    level,
    new: words.filter((w) => w.novel).length,
    review: words.filter((w) => !w.novel).length,
    changes,
  });
}
write('.local/german-intensive-20261124/novelty-audit.json', report);
console.log(report.map(({ changes, ...r }) => r));
