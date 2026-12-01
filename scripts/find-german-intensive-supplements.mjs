import fs from 'node:fs';
import { read, write, lemma, surface } from './german-intensive-data.mjs';
const known = new Set();
for (const level of ['a1', 'a2', 'b1']) {
  const root = 'content/editorial/de-' + level + '-v4/',
    words = read(root + 'vocabulary.json'),
    units = read(root + 'units.json').filter((u) => u.route === 'D'),
    current = new Set(words.map((w) => lemma(w.title))),
    heads = read('.local/german-intensive-20261124/goethe-' + level + '-headwords.json'),
    extra = [];
  for (const h of heads) {
    const key = lemma(h.title);
    if (known.has(key) || current.has(key) || !key || key.length < 3) continue;
    let found;
    for (const u of units) {
      const s = u.nodes.find(
        (s) => s.layout === 'line' && u.translations[s.id] && surface(s.text, h.title),
      );
      if (s) {
        found = {
          title: h.title,
          source: u.source,
          scene: s.id,
          text: s.text,
          translation: u.translations[s.id],
          page: h.page,
        };
        break;
      }
    }
    if (found) extra.push(found);
  }
  write(root + 'supplement-candidates.json', extra);
  for (const w of words) known.add(lemma(w.title));
  if(fs.existsSync(root+'supplements.json'))for(const w of read(root+'supplements.json'))known.add(lemma(w.title));
  console.log(level, extra.length, 'level-matched candidates already spoken in the story');
}
