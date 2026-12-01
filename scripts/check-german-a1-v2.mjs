import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import {
  validatePackage,
  PlayablePackage,
  LanguageSupport,
  StudyGuide,
  initialLessonState,
  lessonTransition,
} from '../packages/shared/src/index.ts';
const read = (p) => JSON.parse(readFileSync(p, 'utf8'));
const catalog = read('content/courses/de-a1-v2-catalog.json');
const support = LanguageSupport.parse(read('content/courses/de-a1-v2-language-support.json'));
StudyGuide.parse(read('content/courses/de-a1-v2-study-guide.json'));
const slugs = catalog.sections.flatMap((s) =>
  s.lessons.flatMap((l) => (l.routes ?? [l]).map((v) => v.slug)),
);
const packages = slugs.map((slug) => {
  const p = read('content/lessons/' + slug + '.json');
  const r = validatePackage(p);
  assert(r.valid, slug + ': ' + r.errors.join('; '));
  return PlayablePackage.parse(p);
});
for (const p of packages) {
  assert(
    p.scenes.some(
      (s) =>
        s.layout === 'line' &&
        s.marks.some((m) => p.lesson.notes.some((n) => n.key === m.note && n.kind === 'grammar')),
    ),
    'No inline grammar ' + p.manifest.id,
  );
}
const spans = readFileSync('content/editorial/de-a1-v2/grammar-spans.txt', 'utf8')
  .split(/\r?\n/)
  .filter((l) => l && !l.startsWith('#'))
  .map((l) => l.split('|'));
for (const [n, key, text] of spans) {
  const p = packages.find((p) =>
    p.manifest.id.endsWith(
      '-' +
        String(Math.ceil(Number(n.replace('b', '')) / 2)).padStart(3, '0') +
        (n.endsWith('b') ? 'b' : ''),
    ),
  );
  assert(
    p.scenes.some(
      (s) =>
        s.layout === 'line' &&
        s.text.includes(text) &&
        s.marks.some((m) => m.note === 'de.a1.' + key.toLowerCase() && m.text === text),
    ),
    'Missing accurate grammar span ' + n + ' ' + text,
  );
}
const translations = new Map(support.lines.map((l) => [l.packageId + '\0' + l.sceneId, l]));
for (const p of packages)
  for (const s of p.scenes.filter((s) => s.layout === 'line')) {
    const t = translations.get(p.manifest.id + '\0' + s.id);
    assert(
      t?.source === s.text && t.translation,
      'Missing translation ' + p.manifest.id + ' ' + s.id,
    );
  }
const routes = [];
for (const route of ['D', 'F'])
  for (const choice of [0, 1]) {
    let flags = {};
    const seenWords = new Set(),
      seenGrammar = new Set();
    let steps = 0;
    for (const p of packages
      .filter((p) => !/-03[6-9]b$/.test(p.manifest.id) || route === 'F')
      .filter((p) => route !== 'F' || !/-03[6-9]$/.test(p.manifest.id))) {
      let state = initialLessonState(p, flags),
        guard = 0;
      while (!p.scenes.find((s) => s.id === state.sceneId)?.terminal) {
        assert(++guard < 500, 'Loop ' + p.manifest.id + ' ' + state.sceneId);
        const scene = p.scenes.find((s) => s.id === state.sceneId);
        assert(scene, 'Missing scene ' + state.sceneId);
        if (scene.exercise) {
          const wrong = scene.choices.find((c) => c.id !== scene.exercise.correct);
          if (wrong) {
            const before = JSON.stringify(state.flags);
            const failed = lessonTransition(p, state, wrong.id, [], true);
            assert.equal(JSON.stringify(failed.flags), before);
            assert.equal(failed.sceneId, state.sceneId);
          }
        }
        const c = scene.exercise
          ? scene.choices.find((c) => c.id === scene.exercise.correct)
          : scene.id === 'u70-decision'
            ? scene.choices[route === 'F' ? 1 : 0]
            : scene.choices[Math.min(choice, scene.choices.length - 1)];
        assert(c, 'No choice ' + scene.id);
        state = lessonTransition(p, state, c.id, [], true);
        steps++;
      }
      for (const n of p.lesson.notes) (n.kind === 'word' ? seenWords : seenGrammar).add(n.key);
      Object.assign(
        flags,
        Object.fromEntries(
          p.lesson.exportFlags
            .filter((k) => state.flags[k] !== undefined)
            .map((k) => [k, state.flags[k]]),
        ),
      );
    }
    assert.equal(seenWords.size, 842, 'word coverage ' + route);
    assert.equal(seenGrammar.size, 64, 'grammar coverage ' + route);
    routes.push({ route, choice, words: seenWords.size, grammarSteps: seenGrammar.size, steps });
  }
const report = {
  packages: packages.length,
  lessons: 55,
  translations: support.lines.length,
  routes,
};
writeFileSync('.local/german-a1-v2/validation.json', JSON.stringify(report, null, 2));
console.log(JSON.stringify(report));
