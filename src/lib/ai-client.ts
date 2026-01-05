/**
 * Cliente de IA simplificado para API Routes y Cliente
 * Usa Google Generative AI directamente sin Genkit para evitar problemas de bundling
 * Soporta tanto servidor (process.env) como cliente (NEXT_PUBLIC_)
 */

import { GoogleGenerativeAI } from '@google/generative-ai';

// Detectar si estamos en cliente o servidor
const isClient = typeof window !== 'undefined';

// Configuración de proveedores - soportar tanto servidor como cliente
const openRouterKey = process.env.OPENROUTER_API_KEY || process.env.NEXT_PUBLIC_OPENROUTER_API_KEY || '';
const googleKey = process.env.GOOGLE_AI_API_KEY || process.env.GOOGLE_API_KEY || process.env.GEMINI_API_KEY || 
                  process.env.NEXT_PUBLIC_GOOGLE_AI_API_KEY || process.env.NEXT_PUBLIC_GOOGLE_API_KEY || process.env.NEXT_PUBLIC_GEMINI_API_KEY || '';

const useOpenRouter = !!openRouterKey && openRouterKey.length >= 30;
const hasGoogleAI = !!googleKey && googleKey.length > 0;

console.log('[AI Client] Configuration:', {
  isClient,
  useOpenRouter,
  hasGoogleAI,
  activeProvider: useOpenRouter ? 'OpenRouter' : (hasGoogleAI ? 'Google AI' : 'None'),
});

// Cliente de Google AI
const googleAI = hasGoogleAI ? new GoogleGenerativeAI(googleKey!) : null;

/**
 * Genera contenido usando el proveedor de IA configurado
 */
export async function generateContent(prompt: string, options: {
  systemPrompt?: string;
  temperature?: number;
  maxTokens?: number;
  jsonMode?: boolean;
} = {}): Promise<string> {
  
  if (!useOpenRouter && !hasGoogleAI) {
    throw new Error('No AI provider configured. Set OPENROUTER_API_KEY or GOOGLE_AI_API_KEY in .env.local');
  }

  if (useOpenRouter) {
    return generateWithOpenRouter(prompt, options);
  }
  
  return generateWithGoogleAI(prompt, options);
}

/**
 * Genera contenido usando OpenRouter
 */
async function generateWithOpenRouter(prompt: string, options: {
  systemPrompt?: string;
  temperature?: number;
  maxTokens?: number;
  jsonMode?: boolean;
} = {}): Promise<string> {
  const model = process.env.OPENROUTER_MODEL || 'openai/gpt-4o-mini';
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:9002';
  
  console.log(`[AI Client] OpenRouter request with model: ${model}`);

  const messages = [];
  
  if (options.systemPrompt) {
    messages.push({
      role: 'system',
      content: options.systemPrompt,
    });
  }

  messages.push({
    role: 'user',
    content: prompt,
  });

  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${openRouterKey}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': siteUrl,
      'X-Title': 'ELIVAS Education Platform',
    },
    body: JSON.stringify({
      model,
      messages,
      temperature: options.temperature ?? 0.7,
      max_tokens: options.maxTokens ?? 4096,
      ...(options.jsonMode && { response_format: { type: 'json_object' } }),
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error(`[AI Client] OpenRouter error: ${response.status} - ${errorText}`);
    
    // Si falla OpenRouter, intentar Google AI como fallback
    if (hasGoogleAI) {
      console.log('[AI Client] Falling back to Google AI');
      return generateWithGoogleAI(prompt, options);
    }
    
    throw new Error(`OpenRouter API error: ${response.status} - ${errorText}`);
  }

  const data = await response.json();
  
  if (!data.choices || data.choices.length === 0) {
    throw new Error('No response from OpenRouter');
  }

  console.log(`[AI Client] OpenRouter response received. Tokens: ${data.usage?.total_tokens || 'unknown'}`);
  
  return data.choices[0].message.content;
}

/**
 * Genera contenido usando Google AI / Gemini
 */
async function generateWithGoogleAI(prompt: string, options: {
  systemPrompt?: string;
  temperature?: number;
  maxTokens?: number;
  jsonMode?: boolean;
} = {}): Promise<string> {
  if (!googleAI) {
    throw new Error('Google AI not configured');
  }

  console.log('[AI Client] Google AI request with model: gemini-2.0-flash');

  const model = googleAI.getGenerativeModel({ 
    model: 'gemini-2.0-flash-exp',
    generationConfig: {
      temperature: options.temperature ?? 0.7,
      maxOutputTokens: options.maxTokens ?? 4096,
      ...(options.jsonMode && { responseMimeType: 'application/json' }),
    },
  });

  let fullPrompt = prompt;
  
  if (options.systemPrompt) {
    fullPrompt = `${options.systemPrompt}\n\n${prompt}`;
  }
  
  if (options.jsonMode) {
    fullPrompt = `${fullPrompt}\n\nIMPORTANT: Respond ONLY with valid JSON. No markdown code blocks, no explanations, just the raw JSON object.`;
  }

  const result = await model.generateContent(fullPrompt);
  const response = result.response;
  
  console.log('[AI Client] Google AI response received');
  
  return response.text();
}

/**
 * Obtiene el estado de configuración de IA
 */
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

export { useOpenRouter, hasGoogleAI };
