import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockGenerateContent = vi.fn();

vi.mock('@google/genai', () => ({
  Type: {
    OBJECT: 'OBJECT',
    STRING: 'STRING',
    NUMBER: 'NUMBER',
  },
  GoogleGenAI: vi.fn().mockImplementation(() => ({
    models: {
      generateContent: mockGenerateContent,
    },
  })),
}));

vi.mock('../config.js', () => ({
  config: {
    geminiApiKey: 'test-key-123456',
    geminiModel: 'gemini-3.5-flash-lite',
    nodeEnv: 'test',
  },
}));

import { processVoiceWithGemini, answerQuestionWithGemini } from '../services/geminiService.js';

describe('Gemini Service Two-Step Pipeline & Guardrails', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('unwraps array JSON responses from Gemini Step 1 and Step 2 cleanly', async () => {
    mockGenerateContent
      .mockResolvedValueOnce({
        text: JSON.stringify([
          {
            transcript: 'मुझे उज्ज्वला योजना की जानकारी चाहिए',
            language: 'hi',
            confidence: 0.96,
          },
        ]),
      })
      .mockResolvedValueOnce({
        text: JSON.stringify({
          intent: 'question',
          schemeId: 'ujjwala',
          answerText: 'प्रधानमंत्री उज्ज्वला योजना के तहत मुफ्त गैस कनेक्शन मिलता है.',
          suggestedFollowUp: 'क्या मैं जरूरी कागजात बताऊँ?',
        }),
      });

    const result = await processVoiceWithGemini(
      Buffer.from('FAKE_AUDIO').toString('base64'),
      'audio/webm'
    );

    expect(result.language).toBe('hi');
    expect(result.transcript).toBe('मुझे उज्ज्वला योजना की जानकारी चाहिए');
    expect(result.answerText).toContain('प्रधानमंत्री उज्ज्वला योजना');
    expect(result.fallback).toBe(false);
  });

  it('skips Step 2 synthesis and asks user to speak clearly when transcript is empty', async () => {
    mockGenerateContent.mockResolvedValueOnce({
      text: JSON.stringify({
        transcript: '',
        language: 'unknown',
        confidence: 0.0,
      }),
    });

    const result = await processVoiceWithGemini(
      Buffer.from('SILENT_AUDIO').toString('base64'),
      'audio/wav',
      'hi'
    );

    expect(mockGenerateContent).toHaveBeenCalledTimes(1);
    expect(result.transcript).toBe('');
    expect(result.language).toBe('hi');
    expect(result.answerText).toContain('आवाज़');
  });

  it('routes typed Devanagari Hindi text to Hindi instead of English when session starts at none', async () => {
    mockGenerateContent.mockResolvedValueOnce({
      text: JSON.stringify({
        intent: 'question',
        schemeId: 'ujjwala',
        answerText: 'प्रधानमंत्री उज्ज्वला योजना में पात्र महिलाओं को मुफ्त एलपीजी कनेक्शन मिलता है.',
        suggestedFollowUp: 'क्या आप पात्रता जानना चाहती हैं?',
      }),
    });

    const res = await answerQuestionWithGemini('मुझे गैस कनेक्शन चाहिए', 'none');

    expect(res.language).toBe('hi');
    expect(res.answerText).toContain('उज्ज्वला योजना');
  });

  it('blocks sensitive Aadhaar input in typed chat before calling Gemini', async () => {
    const res = await answerQuestionWithGemini('My Aadhaar is 2345 6789 0123', 'en');

    expect(mockGenerateContent).not.toHaveBeenCalled();
    expect(res.answerText).toMatch(/Aadhaar/i);
  });

  it('returns localized fallback instead of throwing if Gemini fails during typed chat', async () => {
    mockGenerateContent.mockRejectedValueOnce(new Error('Network timeout'));

    const res = await answerQuestionWithGemini('What is Ujjwala?', 'en');

    expect(res.fallback).toBe(true);
    expect(res.language).toBe('en');
    expect(res.answerText).toContain('Ujjwala');
  });
});
