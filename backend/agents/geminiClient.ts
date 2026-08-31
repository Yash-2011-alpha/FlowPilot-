import { GoogleGenAI, GenerateContentConfig } from '@google/genai';

let aiClient: GoogleGenAI | null = null;

export function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey.trim() === '' || apiKey === 'dummy-key') {
    return null;
  }
  if (!aiClient) {
    aiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return aiClient;
}

export const PRIMARY_GEMINI_MODEL = 'gemini-3.7-flash';
export const FALLBACK_GEMINI_MODELS = ['gemini-flash-latest', 'gemini-3.1-flash-lite'];

export interface ResilientGenOptions {
  contents: string | any;
  config?: GenerateContentConfig;
  preferredModel?: string;
  maxRetriesPerModel?: number;
}

/**
 * Executes a Gemini generateContent request with automatic retry on 503/429/500
 * and automatic fallback across resilient model tiers (gemini-3.7-flash -> gemini-flash-latest).
 */
export async function executeResilientGeneration(options: ResilientGenOptions): Promise<{
  text: string;
  usedModel: string;
} | null> {
  const ai = getGeminiClient();
  if (!ai) {
    return null;
  }

  const modelsToTry = [
    options.preferredModel || PRIMARY_GEMINI_MODEL,
    ...FALLBACK_GEMINI_MODELS.filter((m) => m !== (options.preferredModel || PRIMARY_GEMINI_MODEL)),
  ];

  const maxRetries = options.maxRetriesPerModel ?? 1;

  for (const model of modelsToTry) {
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        const response = await ai.models.generateContent({
          model,
          contents: options.contents,
          config: options.config,
        });

        const text = response.text || '';
        if (text) {
          return { text, usedModel: model };
        }
      } catch (err: any) {
        const errString = String(err?.message || err);
        const isTransient =
          errString.includes('503') ||
          errString.includes('429') ||
          errString.includes('high demand') ||
          errString.includes('UNAVAILABLE') ||
          errString.includes('RESOURCE_EXHAUSTED') ||
          errString.includes('500');

        if (isTransient && attempt < maxRetries) {
          // Wait with jittered backoff before retrying same model
          const backoffMs = 400 * Math.pow(2, attempt) + Math.random() * 200;
          await new Promise((resolve) => setTimeout(resolve, backoffMs));
          continue;
        }

        // Cascade to next model or gracefully fall back
        break;
      }
    }
  }

  return null;
}

/**
 * Safely parses JSON from Gemini responses, stripping Markdown ```json codeblocks if present.
 */
export function extractJsonFromResponse<T = any>(rawText: string, fallback: T): T {
  if (!rawText || !rawText.trim()) return fallback;

  let cleaned = rawText.trim();
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```[a-zA-Z]*\s*/, '').replace(/\s*```$/, '');
  }

  try {
    return JSON.parse(cleaned);
  } catch {
    // Try regex extract for first {...} or [...] block
    const match = cleaned.match(/(\{[\s\S]*\}|\[[\s\S]*\])/);
    if (match) {
      try {
        return JSON.parse(match[0]);
      } catch {
        // Return fallback
      }
    }
    return fallback;
  }
}

