import { NextRequest, NextResponse } from 'next/server';
import { generateContent, useOpenRouter } from '@/lib/ai-client';

export const runtime = 'nodejs';
export const maxDuration = 60;

interface SummaryRequest {
  bookTitle: string;
  topic: string;
  topicDescription?: string;
  includeKeyPoints?: boolean;
  language?: string;
  course?: string;
}

export async function POST(request: NextRequest) {
  try {
    const body: SummaryRequest = await request.json();
    const { bookTitle, topic, topicDescription, includeKeyPoints, language = 'es', course } = body;

    if (!topic) {
      return NextResponse.json(
        { error: 'Topic is required' },
        { status: 400 }
      );
    }

    console.log(`[generate-summary] Request received:`, { bookTitle, topic, language, course });
    console.log(`[generate-summary] Using provider: ${useOpenRouter ? 'OpenRouter' : 'Google AI'}`);

    const systemPrompt = language === 'es' 
      ? `Eres un profesor experto en crear resúmenes educativos claros y completos en español. 
         Adapta el contenido al nivel educativo del estudiante.
         Usa un lenguaje accesible pero preciso.
         Incluye ejemplos prácticos cuando sea apropiado.`
      : `You are an expert teacher in creating clear and comprehensive educational summaries in English.
         Adapt the content to the student's educational level.
         Use accessible but precise language.
         Include practical examples when appropriate.`;

    const courseContext = course ? (language === 'es' 
      ? `\nNivel educativo del estudiante: ${course}. Adapta el contenido a este nivel.`
      : `\nStudent's educational level: ${course}. Adapt the content to this level.`) : '';

    const topicContext = topicDescription 
      ? (language === 'es' 
        ? `\nDescripción del tema: ${topicDescription}`
        : `\nTopic description: ${topicDescription}`)
      : '';

    const keyPointsInstruction = includeKeyPoints 
      ? (language === 'es'
        ? '\n\nAl final, incluye una sección titulada "## Puntos Clave" con una lista de los 5-7 conceptos más importantes.'
        : '\n\nAt the end, include a section titled "## Key Points" with a list of the 5-7 most important concepts.')
      : '';

    const prompt = language === 'es'
      ? `Genera un resumen educativo completo sobre el tema "${topic}"${bookTitle ? ` de la asignatura "${bookTitle}"` : ''}.${courseContext}${topicContext}

El resumen debe:
1. Comenzar con una introducción clara del tema
2. Desarrollar los conceptos principales de forma organizada
3. Incluir definiciones importantes
4. Proporcionar ejemplos cuando sea relevante
5. Usar formato Markdown con títulos y subtítulos apropiados${keyPointsInstruction}

Genera el resumen completo en formato Markdown.`
      : `Generate a comprehensive educational summary about the topic "${topic}"${bookTitle ? ` from the subject "${bookTitle}"` : ''}.${courseContext}${topicContext}

The summary should:
1. Start with a clear introduction to the topic
2. Develop the main concepts in an organized way
3. Include important definitions
4. Provide examples when relevant
5. Use Markdown format with appropriate headings and subheadings${keyPointsInstruction}

Generate the complete summary in Markdown format.`;

    const content = await generateContent(prompt, {
      systemPrompt,
      temperature: 0.7,
      maxTokens: 4096,
    });

    // Extraer puntos clave si se solicitaron
    let keyPoints: string[] = [];
    if (includeKeyPoints) {
      const keyPointsMatch = content.match(/##\s*(Puntos Clave|Key Points)\s*\n([\s\S]*?)(?:\n##|$)/i);
      if (keyPointsMatch) {
        const keyPointsText = keyPointsMatch[2];
        keyPoints = keyPointsText
          .split('\n')
          .filter(line => line.trim().startsWith('-') || line.trim().startsWith('*') || /^\d+\./.test(line.trim()))
          .map(line => line.replace(/^[-*\d.]+\s*/, '').trim())
          .filter(point => point.length > 0);
      }
    }

    console.log(`[generate-summary] Summary generated successfully. Length: ${content.length} chars`);

    return NextResponse.json({
      title: `Resumen: ${topic}`,
      summary: content,
      content,
      keyPoints,
      success: true,
    });

  } catch (error) {
    console.error('[generate-summary] Error:', error);
    return NextResponse.json(
      { 
        error: error instanceof Error ? error.message : 'Failed to generate summary',
        success: false 
      },
      { status: 500 }
    );
  }
}
