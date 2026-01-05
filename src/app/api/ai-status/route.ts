import { NextResponse } from 'next/server';
import { getAIStatus, useOpenRouter } from '@/lib/ai-client';

export const runtime = 'nodejs';
export const dynamic = 'force-static';

export async function GET() {
  try {
    // Verificar configuración de OpenRouter
    const openRouterKey = process.env.OPENROUTER_API_KEY;
    const hasOpenRouter = !!openRouterKey && openRouterKey.length >= 30;
    
    // Verificar configuración de Google AI
    const googleKey = process.env.GOOGLE_AI_API_KEY || process.env.GOOGLE_API_KEY || process.env.GEMINI_API_KEY;
    const hasGoogleAI = !!googleKey && googleKey.length > 0;

    // Verificar variables públicas
    const publicAiEnabled = process.env.NEXT_PUBLIC_AI_ENABLED === 'true';
    
    // Determinar el proveedor activo
    let activeProvider = 'none';
    let modelName = 'N/A';
    
    if (hasOpenRouter) {
      activeProvider = 'openrouter';
      modelName = process.env.OPENROUTER_MODEL || 'openai/gpt-4o-mini';
    } else if (hasGoogleAI) {
      activeProvider = 'google-ai';
      modelName = 'gemini-2.0-flash';
    }

    const status = {
      configured: hasOpenRouter || hasGoogleAI,
      activeProvider,
      modelName,
      providers: {
        openrouter: {
          configured: hasOpenRouter,
          keyLength: openRouterKey ? openRouterKey.length : 0,
          model: process.env.OPENROUTER_MODEL || 'openai/gpt-4o-mini',
        },
        googleAI: {
          configured: hasGoogleAI,
          keyPresent: !!googleKey,
        },
      },
      publicConfig: {
        aiEnabled: publicAiEnabled,
        providers: process.env.NEXT_PUBLIC_AI_PROVIDERS || '',
      },
      useOpenRouter: useOpenRouter,
      timestamp: new Date().toISOString(),
    };

    console.log('[ai-status] Status check:', status);

    return NextResponse.json({
      success: true,
      ...status,
    });

  } catch (error) {
    console.error('[ai-status] Error checking status:', error);
    return NextResponse.json(
      { 
        success: false,
        error: error instanceof Error ? error.message : 'Failed to check AI status',
        configured: false,
        activeProvider: 'none',
      },
      { status: 500 }
    );
  }
}
