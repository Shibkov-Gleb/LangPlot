import { existsSync, readFileSync, unlinkSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
vi.mock('node:timers/promises', () => ({ setTimeout: async () => {} }));
import { generateSpeechBatch, speechBatchState } from '../../apps/api/src/tts-batch';
import { pcmWave } from '../../packages/agents/src/gemini-speech';
afterEach(() => vi.unstubAllGlobals());
describe('native Gemini batches', () => {
  it.each([
    ['German (Germany)', 'de-de-storyteller-6', 'Guten Abend.'],
    ['Spanish (Spain)', 'es-es-commercial-3', 'Buenas tardes.'],
  ])(
    'sends only the %s transcript and resumes without resubmitting accepted work',
    async (language, voice, text) => {
      const line = {
        key: randomUUID(),
        speaker: 'reader',
        text,
        voice,
        direction: 'English editorial instruction. 95 to 110 words per minute.',
        language,
      };
      const model = 'gemini-3.8-flash-tts';
      const { statePath } = speechBatchState([line], model);
      const wav = pcmWave(Uint8Array.from([0, 0, 1, 0]), 24000);
      let submissions = 0;
      const fetch = vi.fn(async (_url: string, init?: RequestInit) => {
        if (init?.method === 'POST') {
          submissions++;
          const request = JSON.parse(init.body as string).batch.input_config.requests.requests[0]
            .request;
          expect(request.contents[0].parts).toEqual([{ text }]);
          expect(
            request.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName,
          ).toBe(voice);
          // A rejected quota request has not created a batch; it is safe to retry.
          if (submissions === 1)
            return new Response(JSON.stringify({ error: { details: [] } }), { status: 429 });
          return new Response(
            JSON.stringify({ name: 'batches/test' + line.key.replaceAll('-', '') }),
          );
        }
        return new Response(
          JSON.stringify({
            done: true,
            metadata: { state: 'BATCH_STATE_SUCCEEDED' },
            response: {
              inlinedResponses: {
                inlinedResponses: [
                  {
                    metadata: { key: line.key },
                    response: {
                      candidates: [
                        {
                          finishReason: 'STOP',
                          content: {
                            parts: [
                              {
                                inlineData: { mimeType: 'audio/wav', data: wav.toString('base64') },
                              },
                            ],
                          },
                        },
                      ],
                    },
                  },
                ],
              },
            },
          }),
        );
      });
      vi.stubGlobal('fetch', fetch);
      const save = vi.fn(
        async (_line: unknown, _bytes: Uint8Array, _delivery?: { tempo: number }) => {},
      );
      try {
        await generateSpeechBatch(
          [line],
          [line],
          model,
          'local-test-secret',
          language,
          save,
          new AbortController().signal,
        );
        expect(save).toHaveBeenCalledOnce();
        expect(save.mock.calls[0]![2]).toEqual({ tempo: 0.82 });
        expect(submissions).toBe(2);
        expect(JSON.parse(readFileSync(statePath, 'utf8')).jobs[0].processed).toBe(true);
        fetch.mockClear();
        await generateSpeechBatch(
          [line],
          [],
          model,
          'local-test-secret',
          language,
          save,
          new AbortController().signal,
        );
        expect(fetch).not.toHaveBeenCalled();
      } finally {
        if (existsSync(statePath)) unlinkSync(statePath);
      }
    },
  );
});
