import {genkit} from 'genkit';
import {googleAI} from '@genkit-ai/googleai';
import { openrouter } from '@/lib/openrouter';

// Determinar si usar OpenRouter o Google AI basado en la configuración
const openRouterKey = process.env.OPENROUTER_API_KEY;
const useOpenRouter = !!openRouterKey && openRouterKey.length >= 30;

// Verificar si hay configuración de Google AI
const googleKey = process.env.GOOGLE_AI_API_KEY || process.env.GOOGLE_API_KEY || process.env.GEMINI_API_KEY;
const hasGoogleAI = !!googleKey && googleKey.length > 0;

console.log('[AI] Configuration:', {
  useOpenRouter,
  hasGoogleAI,
  activeProvider: useOpenRouter ? 'OpenRouter' : (hasGoogleAI ? 'Google AI' : 'None'),
});

// Configurar Genkit con Google AI (para compatibilidad con código existente)
export const ai = genkit({
  plugins: [googleAI({
    apiKey: googleKey,
  })],
  model: 'googleai/gemini-2.0-flash',
});

// Exportar OpenRouter para uso directo
export { openrouter, useOpenRouter };

// Helper para generar contenido usando el proveedor configurado
export async function generateWithAI(prompt: string, options: {
  systemPrompt?: string;
  temperature?: number;
  maxTokens?: number;
  jsonMode?: boolean;
} = {}): Promise<string> {
  // Verificar si hay algún proveedor configurado
  if (!useOpenRouter && !hasGoogleAI) {
    console.error('[AI] No AI provider configured. Set OPENROUTER_API_KEY or GOOGLE_AI_API_KEY');
    throw new Error('No AI provider configured. Please configure OPENROUTER_API_KEY or GOOGLE_AI_API_KEY in .env.local');
  }

  if (useOpenRouter) {
    console.log('[AI] Using OpenRouter with model:', process.env.OPENROUTER_MODEL || 'openai/gpt-4o-mini');
    try {
      return await openrouter.generateContent(prompt, options);
    } catch (error) {
      console.error('[AI] OpenRouter error:', error);
      // Si OpenRouter falla y tenemos Google AI como fallback
      if (hasGoogleAI) {
        console.log('[AI] Falling back to Google AI');
        return generateWithGoogleAI(prompt, options);
      }
      throw error;
    }
  }
  
  // Usar Google AI
  return generateWithGoogleAI(prompt, options);
}

// Helper interno para Google AI
async function generateWithGoogleAI(prompt: string, options: {
  systemPrompt?: string;
  temperature?: number;
  maxTokens?: number;
  jsonMode?: boolean;
} = {}): Promise<string> {
  console.log('[AI] Using Google AI (Genkit) with model: gemini-2.0-flash');
  
  let fullPrompt = prompt;
  if (options.systemPrompt) {
    fullPrompt = `${options.systemPrompt}\n\n${prompt}`;
  }
  
  // Si es modo JSON, agregar instrucción explícita
  if (options.jsonMode) {
    fullPrompt = `${fullPrompt}\n\nIMPORTANT: Respond ONLY with valid JSON. No markdown code blocks, no explanations, just the raw JSON object.`;
  }
  
  const result = await ai.generate({
    prompt: fullPrompt,
    config: {
      temperature: options.temperature ?? 0.7,
      maxOutputTokens: options.maxTokens ?? 4096,
    },
  });
  
  return result.text;
}

// Verificar estado de configuración de IA
export function getAIStatus() {
  return {
    configured: useOpenRouter || hasGoogleAI,
    useOpenRouter,
    hasGoogleAI,
    activeProvider: useOpenRouter ? 'openrouter' : (hasGoogleAI ? 'google-ai' : 'none'),
    model: useOpenRouter 
      ? (process.env.OPENROUTER_MODEL || 'openai/gpt-4o-mini')
      : (hasGoogleAI ? 'gemini-2.0-flash' : 'none'),
  };
}
