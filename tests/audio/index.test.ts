import { describe, it } from 'vitest';
import { createAudio } from '../../src';
import { expectPost, setupCloudMocks } from '../utils/cloud.mock';

describe('createAudio', () => {
  setupCloudMocks();

  const transcription = {
    text: 'Hello', scene: 'default', usage: { inputTokens: 10, outputTokens: 2, totalTokens: 12 },
  };

  it.each([
    ['an audio URL', { audio: 'https://example.test/audio.mp3', prompt: 'Transcribe the audio' }],
    ['a data URI with options', { audio: 'data:audio/wav;base64,AA==', scene: 'meeting', prompt: 'Keep speaker labels' }],
  ])('transcribes audio from %s', async (_label, input) => {
    await expectPost('/audio/transcriptions', createAudio().transcribe, input, transcription);
  });
});
