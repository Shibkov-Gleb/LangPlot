import { statSync } from 'node:fs';
import { expect } from 'vitest';
import type { PrismaClient } from '../../apps/api/node_modules/@prisma/client';

// An edition can gain a recording through speech-bindings.json without changing its lesson JSON.
export async function checkEditionAudio(db: PrismaClient, playId: string, url: string) {
  const { playDto } = await import('../../apps/api/src/play-service.js');
  const play = await db.playthrough.findUniqueOrThrow({
    where: { id: playId },
    include: { contentVersion: true },
  });
  const data = JSON.parse(JSON.stringify(play.contentVersion.data));
  const sceneId = (play.state as { sceneId: string }).sceneId;
  const line = data.scenes.find((s: { id: string }) => s.id === sceneId);
  expect(url).toMatch(
    new RegExp('^/assets/voices/' + play.language + '-b1-gemini/[a-f0-9]+\\.mp3$'),
  );
  expect(statSync('apps/web/public' + url).size).toBeGreaterThan(0);
  expect(playDto(play).view).toMatchObject({ speech: url, speechPending: false });
  // Simulate an editorial change without modifying the saved version or any recording.
  delete line.voiceId;
  line.text = 'Test line with no matching audio.';
  const changed = playDto({ ...play, contentVersion: { ...play.contentVersion, data } });
  expect(changed.view?.speech).toBeUndefined();
  expect(changed.view?.speechPending).toBe(true);
}
