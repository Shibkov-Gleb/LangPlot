// V8 compatibility: existing editions retain their original behavior.
import { z } from 'zod';
import type { PlayablePackage } from './content';
import type { GameState } from './contracts';
import { introducedSkills } from './learning-sequence';

export const ChatPractice = z.object({
  vocabulary: z.array(z.object({ skillId: z.string(), word: z.string(), meaning: z.string() })),
  grammar: z.array(
    z.object({
      skillId: z.string(),
      title: z.string(),
      explanation: z.string(),
      example: z.string().optional(),
    }),
  ),
});
export type ChatPractice = z.infer<typeof ChatPractice>;

export function lessonChatPractice(content: PlayablePackage, state?: GameState): ChatPractice {
  // learningObjectives may contain the whole curriculum. Use this lesson's
  // exercises instead of accidentally making the learner practise old topics.
  const skills = new Set(
    content.scenes.filter((s) => s.exercise && !s.exercise.review).map((s) => s.exercise!.skill),
  );
  const taught = (content.schemaVersion === 6 || (content.schemaVersion === 7 || content.schemaVersion === 8)) && state ? introducedSkills(content, state) : undefined;
  const words = content.lesson.notes.filter((n) => n.kind === 'word' && (!taught || taught.has(n.key)));
  const answers = new Set(
    content.scenes
      .filter((s) => s.exercise && !s.exercise.review)
      .flatMap((scene) =>
        scene.choices
          .filter((choice) => choice.id === scene.exercise!.correct)
          .map((choice) => choice.label.toLowerCase()),
      ),
  );
  const priority = (note: (typeof words)[number]) =>
    skills.has(note.key) || answers.has(note.title.toLowerCase());
  return {
    vocabulary: [...words.filter(priority), ...words.filter((n) => !priority(n))]
      .slice(0, 16)
      .map((n) => ({ skillId: n.key, word: n.title, meaning: n.meaning })),
    grammar: content.lesson.notes
      .filter((n) => n.kind === 'grammar' && skills.has(n.key) && (!taught || taught.has(n.key)))
      .slice(0, 3)
      .map((n) => ({ skillId: n.key, title: n.title, explanation: n.meaning, example: n.example })),
  };
}
