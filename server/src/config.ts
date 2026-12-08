import dotenv from 'dotenv';
import path from 'path';

// Load .env from cwd, parent repo root, or default location
dotenv.config({ path: path.resolve(process.cwd(), '.env') });
dotenv.config({ path: path.resolve(process.cwd(), '../.env') });
dotenv.config();

export const config = {
  port: parseInt(process.env.PORT || '3001', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction: process.env.NODE_ENV === 'production',
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  geminiModel: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
  ttsProvider: process.env.TTS_PROVIDER || 'google',
  maxAudioSizeBytes: 2 * 1024 * 1024, // 2MB
  maxAudioDurationSeconds: 30,
  maxChatMessageChars: 500,
  supportedLanguages: [
    { code: 'en', bcp47: 'en-IN', name: 'English', nativeName: 'English' },
    { code: 'hi', bcp47: 'hi-IN', name: 'Hindi', nativeName: 'हिन्दी' },
    { code: 'te', bcp47: 'te-IN', name: 'Telugu', nativeName: 'తెలుగు' },
    { code: 'ta', bcp47: 'ta-IN', name: 'Tamil', nativeName: 'தமிழ்' },
    { code: 'kn', bcp47: 'kn-IN', name: 'Kannada', nativeName: 'ಕನ್ನಡ' },
    { code: 'ml', bcp47: 'ml-IN', name: 'Malayalam', nativeName: 'മലയാളം' },
    { code: 'bn', bcp47: 'bn-IN', name: 'Bengali', nativeName: 'বাংলা' },
    { code: 'mr', bcp47: 'mr-IN', name: 'Marathi', nativeName: 'मराठी' },
  ] as const,
};

export type SupportedLanguageCode = (typeof config.supportedLanguages)[number]['code'];
