import fs from 'node:fs';
import { createHash } from 'node:crypto';
const read = (path) => JSON.parse(fs.readFileSync(path, 'utf8'));
const write = (path, data) => fs.writeFileSync(path, JSON.stringify(data, null, 2) + '\n');
const extra = read('.local/german-courses/extra-texts.json');
for (const [level, last] of [
  ['a1', 110],
  ['a2', 140],
  ['b1', 170],
]) {
  const file = `content/lessons/de-${level}-${last}.json`,
    content = read(file);
  const supportFile = `content/courses/de-${level}-language-support.json`,
    support = read(supportFile);
  const voiceFile = `.local/german-courses/${level.toUpperCase()}-speech.json`,
    voices = read(voiceFile);
  let added = 0;
  for (const scene of [...content.scenes]) {
    if (!/^epilogue-\d-\d+$/.test(scene.id) || scene.layout !== 'reading') continue;
    const quotes = [...scene.text.matchAll(/«([^»]+)»/g)]
      .map((m) => m[1])
      .filter((t) => /[A-Za-zÄÖÜäöüß]/.test(t) && !/[А-Яа-яЁё]/.test(t));
    if (!quotes.length) continue;
    const original = scene.choices[0].target;
    if (original.startsWith(scene.id + '-quote-')) continue;
    scene.choices[0].target = scene.id + '-quote-0';
    for (const [i, text] of quotes.entries()) {
      const id = scene.id + '-quote-' + i;
      const hash = createHash('sha256')
          .update(level.toUpperCase() + '\0' + text)
          .digest('hex')
          .slice(0, 24),
        voiceId = 'voice-' + hash;
      if (!content.resources.some((r) => r.id === voiceId))
        content.resources.push({
          id: voiceId,
          path: `assets/voices/de-${level}/${hash}.mp3`,
          mediaType: 'audio',
        });
      voices[hash] = text;
      content.scenes.push({
        id,
        layout: 'line',
        phase: 'dialogue',
        text,
        resourceId: scene.resourceId,
        voiceId,
        marks: [],
        caption: 'Эпилог · прочитайте реплику и откройте перевод по нажатию',
        choices: [
          {
            id: 'next-' + id,
            label: 'Далее',
            target: i === quotes.length - 1 ? original : scene.id + '-quote-' + (i + 1),
            setFlags: {},
          },
        ],
      });
      support.lines.push({
        packageId: content.manifest.id,
        sceneId: id,
        source: text,
        translation: '',
      });
      extra.push(text);
      added++;
    }
  }
  write(file, content);
  write(supportFile, support);
  write(voiceFile, voices);
  console.log(level, 'epilogue lines added', added, 'total translations', support.lines.length);
}
write('.local/german-courses/extra-texts.json', [...new Set(extra)]);
