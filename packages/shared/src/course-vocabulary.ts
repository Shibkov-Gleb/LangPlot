type VocabularyLesson = {
  route?: 'D' | 'F';
  notes: readonly { kind: string; title: string; meaning: string }[];
};

/** Distinct study entries on a single route; repeated examples are not new words. */
export function courseVocabularyRange(lessons: readonly VocabularyLesson[]) {
  const normalize = (text: string) => text.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();
  const counts = (['D', 'F'] as const).map((route) => {
    const entries = new Set<string>();
    for (const lesson of lessons) {
      if (lesson.route && lesson.route !== route) continue;
      for (const note of lesson.notes) {
        if (note.kind === 'word') entries.add(normalize(note.title) + '\0' + normalize(note.meaning));
      }
    }
    return entries.size;
  });
  return { min: Math.min(...counts), max: Math.max(...counts) };
}
