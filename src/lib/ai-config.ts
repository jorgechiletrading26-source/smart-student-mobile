// Configuración centralizada de IA para Smart Student
// Este archivo proporciona API keys con fallback para entorno móvil (APK)
// En desarrollo y web, usa las variables de entorno
// En móvil (Capacitor), usa los fallbacks hardcodeados

// API Keys con fallback para entorno móvil (APK)
// IMPORTANTE: En producción real, estas keys deberían estar protegidas
// mediante un backend/proxy. Para desarrollo y uso educativo, se incluyen aquí.

const FALLBACK_GEMINI_KEY = 'AIzaSyDtQ5xsARPuZWIgGCQYkzXQFRjdIODCPgc';
const FALLBACK_OPENROUTER_KEY = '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';

/**
 * Obtiene la API key de Google/Gemini
 * Prioridad: env var > fallback
 */
export function getGeminiApiKey(): string {
  return (
    process.env.NEXT_PUBLIC_GOOGLE_API_KEY ||
    process.env.NEXT_PUBLIC_GEMINI_API_KEY ||
    process.env.GOOGLE_API_KEY ||
    process.env.GEMINI_API_KEY ||
    FALLBACK_GEMINI_KEY
  );
}

/**
 * Obtiene la API key de OpenRouter
 * Prioridad: env var > fallback
 */
export function getOpenRouterApiKey(): string {
  return (
    process.env.NEXT_PUBLIC_OPENROUTER_API_KEY ||
    process.env.OPENROUTER_API_KEY ||
    FALLBACK_OPENROUTER_KEY
  );
}

/**
 * Verifica si la IA está configurada y disponible
 */
export function isAIConfigured(): boolean {
  const geminiKey = getGeminiApiKey();
  const openRouterKey = getOpenRouterApiKey();
  
  const hasGemini = !!geminiKey && geminiKey.startsWith('AIza');
  const hasOpenRouter = !!openRouterKey && openRouterKey.startsWith('sk-or-');
  
  return hasGemini || hasOpenRouter;
}

/**
 * Obtiene la URL base para la API de Gemini
 */
export function getGeminiApiUrl(model: string = 'gemini-2.0-flash'): string {
  const apiKey = getGeminiApiKey();
  return `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
}

/**
 * Obtiene la URL base para OpenRouter
 */
export function getOpenRouterApiUrl(): string {
  return 'https://openrouter.ai/api/v1/chat/completions';
}

/**
 * Cliente simple para llamadas a Gemini desde el cliente (navegador/móvil)
 */
export async function callGeminiAPI(prompt: string, options: {
  model?: string;
  temperature?: number;
  maxTokens?: number;
} = {}): Promise<string> {
  const {
    model = 'gemini-2.0-flash',
    // temperature = 0.7,
    // maxTokens = 4096,
  } = options;

  const apiKey = getGeminiApiKey();
  
  if (!apiKey || !apiKey.startsWith('AIza')) {
    console.error('[AI] No valid Gemini API key available');
    throw new Error('Gemini API key not configured');
  }

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
  
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      contents: [{
        parts: [{
          text: prompt
        }]
      }]
    })
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error(`[AI] Gemini API Error (${response.status}):`, errorText);
    throw new Error(`Gemini API error: ${response.status}`);
  }

  const data = await response.json();
  const generatedText = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
  
  if (!generatedText) {
    throw new Error('Empty response from Gemini API');
  }
  
  return generatedText;
}

/**
 * Cliente simple para llamadas a OpenRouter desde el cliente (navegador/móvil)
 */
export async function callOpenRouterAPI(
  messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>,
  options: {
    model?: string;
    temperature?: number;
    maxTokens?: number;
  } = {}
): Promise<string> {
  const {
    model = 'openai/gpt-4o-mini',
    temperature = 0.7,
    maxTokens = 4096,
  } = options;

  const apiKey = getOpenRouterApiKey();
  
  if (!apiKey || !apiKey.startsWith('sk-or-')) {
    console.error('[AI] No valid OpenRouter API key available');
    throw new Error('OpenRouter API key not configured');
  }

  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
      'HTTP-Referer': 'https://smart-student.app',
      'X-Title': 'Smart Student',
    },
    body: JSON.stringify({
      model,
      messages,
      temperature,
      max_tokens: maxTokens,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error(`[AI] OpenRouter API Error (${response.status}):`, errorText);
    throw new Error(`OpenRouter API error: ${response.status}`);
  }

  const data = await response.json();
  const generatedText = data.choices?.[0]?.message?.content || '';
  
  if (!generatedText) {
    throw new Error('Empty response from OpenRouter API');
  }
  
  return generatedText;
}

/**
 * Función de alto nivel que intenta Gemini primero, luego OpenRouter como fallback
 */
export async function generateWithAI(prompt: string, options: {
  systemPrompt?: string;
  preferProvider?: 'gemini' | 'openrouter';
  temperature?: number;
  maxTokens?: number;
} = {}): Promise<string> {
  const { preferProvider = 'gemini', systemPrompt, ...restOptions } = options;

  // Intentar con el proveedor preferido primero
  if (preferProvider === 'gemini') {
    try {
      const fullPrompt = systemPrompt ? `${systemPrompt}\n\n${prompt}` : prompt;
      return await callGeminiAPI(fullPrompt, restOptions);
    } catch (error) {
      console.warn('[AI] Gemini failed, trying OpenRouter...', error);
      // Fallback a OpenRouter
      const messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [];
      if (systemPrompt) {
        messages.push({ role: 'system', content: systemPrompt });
      }
      messages.push({ role: 'user', content: prompt });
      return await callOpenRouterAPI(messages, restOptions);
    }
  } else {
    try {
      const messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [];
      if (systemPrompt) {
        messages.push({ role: 'system', content: systemPrompt });
      }
      messages.push({ role: 'user', content: prompt });
      return await callOpenRouterAPI(messages, restOptions);
    } catch (error) {
      console.warn('[AI] OpenRouter failed, trying Gemini...', error);
      // Fallback a Gemini
      const fullPrompt = systemPrompt ? `${systemPrompt}\n\n${prompt}` : prompt;
      return await callGeminiAPI(fullPrompt, restOptions);
    }
  }
}

// Exportar constantes para uso directo si es necesario
export const AI_CONFIG = {
  geminiKey: getGeminiApiKey(),
  openRouterKey: getOpenRouterApiKey(),
  isConfigured: isAIConfigured(),
  geminiUrl: getGeminiApiUrl(),
  openRouterUrl: getOpenRouterApiUrl(),
};

export default AI_CONFIG;
