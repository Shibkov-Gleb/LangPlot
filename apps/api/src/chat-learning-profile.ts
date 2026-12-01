// V8 compatibility: existing editions retain their original behavior.
import { PlayablePackage, GameState, introducedSkills } from '@langplot/shared';
import type { ChatContext } from '@langplot/agents';
import { readyLessons } from './course-catalog.js';
import { db } from './db.js';

export async function chatLearningProfile(content: PlayablePackage, state: GameState, userId: string): Promise<NonNullable<ChatContext['learningProfile']>> {
  const current = [...readyLessons.values()].find(l => l.content.manifest.id === content.manifest.id);
  const notes = new Map<string, PlayablePackage['lesson']['notes'][number]>();
  function add(p: PlayablePackage, s: GameState) {
    const seen = (p.schemaVersion === 6 || (p.schemaVersion === 7 || p.schemaVersion === 8)) ? introducedSkills(p, s) : new Set(p.scenes.filter(scene => s.visited.includes(scene.id) && ['line','reading'].includes(scene.layout)).flatMap(scene => scene.marks.map(m=>m.note)));
    for (const note of p.lesson.notes) if (seen.has(note.key)) notes.set(note.key, note);
  }
  if (current) {
    const route = current.route ?? (state.flags['story.route-f'] ? 'F' : 'D');
    const previous = [...readyLessons.values()].filter(l => l.course === current.course && l.number < current.number && (!l.route || l.route === route));
    if (previous.length) {
      const rows = await db.playthrough.findMany({where:{userId,contentVersion:{packageId:{in:previous.map(l=>l.content.manifest.id)}}},include:{contentVersion:true},orderBy:{updatedAt:'desc'}});
      const completed = new Set<string>();
      for (const row of rows) {
        if (completed.has(row.contentVersion.packageId)) continue;
        const p = PlayablePackage.parse(row.contentVersion.data), s = GameState.parse(row.state);
        if (!s.flags['review.only'] && p.scenes.some(scene=>scene.terminal&&scene.id===s.sceneId)) { add(p,s); completed.add(row.contentVersion.packageId); }
      }
    }
  }
  add(content,state);
  const support = (content.schemaVersion === 6 || (content.schemaVersion === 7 || content.schemaVersion === 8)) ? content.lesson.phoneSupport : undefined;
  return {mode:support?.mode??'free',vocabulary:[...notes.values()].filter(n=>n.kind==='word').map(n=>n.title),grammar:[...notes.values()].filter(n=>n.kind==='grammar').map(n=>n.title+': '+n.meaning),patterns:support?.patterns??[]};
}
