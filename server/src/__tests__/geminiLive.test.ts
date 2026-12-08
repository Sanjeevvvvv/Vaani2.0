import { describe, it, expect } from 'vitest';
import { processChatWithGemini, processVoiceWithGemini } from '../services/geminiService.js';
import { config } from '../config.js';

describe('Live Gemini Integration Test (Key-Gated)', () => {
  // These tests call the paid Gemini API and need outbound network access. Keep
  // normal test runs deterministic; opt in explicitly with RUN_LIVE_GEMINI_TESTS=true.
  const runLiveTests =
    process.env.RUN_LIVE_GEMINI_TESTS === 'true' &&
    Boolean(config.geminiApiKey && config.geminiApiKey.length > 5);

  it.skipIf(!runLiveTests)('executes live grounding chat query against Gemini in Hindi', async () => {
    const res = await processChatWithGemini(
      'प्रधानमंत्री उज्ज्वला योजना में कौन पात्र है?',
      'hi',
      []
    );
    expect(res.answerText).toBeDefined();
    expect(res.answerText.length).toBeGreaterThan(10);
    expect(res.language).toBe('hi');
  });

  it.skipIf(!runLiveTests)('executes live voice understanding against Gemini with audio sample', async () => {
    // Generate valid 0.5s 16kHz mono PCM WAV base64
    const pcmData = Buffer.alloc(16000);
    const wavHeader = Buffer.alloc(44);
    wavHeader.write('RIFF', 0);
    wavHeader.writeUInt32LE(36 + pcmData.length, 4);
    wavHeader.write('WAVE', 8);
    wavHeader.write('fmt ', 12);
    wavHeader.writeUInt32LE(16, 16);
    wavHeader.writeUInt16LE(1, 20);
    wavHeader.writeUInt16LE(1, 22);
    wavHeader.writeUInt32LE(16000, 24);
    wavHeader.writeUInt32LE(32000, 28);
    wavHeader.writeUInt16LE(2, 32);
    wavHeader.writeUInt16LE(16, 34);
    wavHeader.write('data', 36);
    wavHeader.writeUInt32LE(pcmData.length, 40);

    const wavBase64 = Buffer.concat([wavHeader, pcmData]).toString('base64');
    const res = await processVoiceWithGemini(wavBase64, 'audio/wav');
    expect(res).toBeDefined();
    expect(res.fallback).toBe(false);
    expect(res.answerText).toBeTruthy();
  }, 20000);
});
