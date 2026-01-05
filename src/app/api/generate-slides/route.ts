import { NextRequest, NextResponse } from 'next/server';
import { generateContent, useOpenRouter } from '@/lib/ai-client';

export const runtime = 'nodejs';
export const maxDuration = 60;

interface SlideContent {
  title: string;
  content: string;
  bulletPoints?: string[];
  notes?: string;
}

interface SlidesRequest {
  topic: string;
  subject?: string;
  course?: string;
  language?: string;
  slideCount?: number;
  style?: 'educational' | 'professional' | 'fun';
}

export async function POST(request: NextRequest) {
  try {
    const body: SlidesRequest = await request.json();
    const { 
      topic, 
      subject, 
      course, 
      language = 'es', 
      slideCount = 8,
      style = 'educational'
    } = body;

    if (!topic) {
      return NextResponse.json(
        { error: 'Topic is required' },
        { status: 400 }
      );
    }

    console.log(`[generate-slides] Request received:`, { topic, subject, course, language, slideCount, style });
    console.log(`[generate-slides] Using provider: ${useOpenRouter ? 'OpenRouter' : 'Google AI'}`);

    const styleDescriptions = {
      educational: language === 'es' 
        ? 'educativo y didáctico, con explicaciones claras'
        : 'educational and didactic, with clear explanations',
      professional: language === 'es'
        ? 'profesional y formal, conciso y directo'
        : 'professional and formal, concise and direct',
      fun: language === 'es'
        ? 'divertido y engaging, con ejemplos creativos'
        : 'fun and engaging, with creative examples'
    };

    const systemPrompt = language === 'es'
      ? `Eres un experto en crear presentaciones educativas atractivas y efectivas en español.
         Genera contenido claro, estructurado y visualmente descriptivo.
         Responde SIEMPRE en formato JSON válido.`
      : `You are an expert in creating attractive and effective educational presentations in English.
         Generate clear, structured, and visually descriptive content.
         ALWAYS respond in valid JSON format.`;

    const courseContext = course ? (language === 'es'
      ? `\nNivel educativo: ${course}.`
      : `\nEducational level: ${course}.`) : '';

    const subjectContext = subject ? (language === 'es'
      ? `\nAsignatura: ${subject}.`
      : `\nSubject: ${subject}.`) : '';

    const prompt = language === 'es'
      ? `Genera una presentación de ${slideCount} diapositivas sobre el tema "${topic}".${subjectContext}${courseContext}

Estilo: ${styleDescriptions[style]}

Responde ÚNICAMENTE con un JSON válido con esta estructura exacta:
{
  "title": "Título de la presentación",
  "topic": "${topic}",
  "slides": [
    {
      "slideNumber": 1,
      "title": "Título de la diapositiva",
      "content": "Contenido principal en formato claro",
      "bulletPoints": ["Punto 1", "Punto 2", "Punto 3"],
      "notes": "Notas del presentador",
      "imageDescription": "Descripción de la imagen sugerida para esta diapositiva"
    }
  ],
  "summary": "Resumen breve de la presentación"
}

Estructura recomendada:
- Diapositiva 1: Título y objetivos de aprendizaje
- Diapositivas 2-${slideCount - 2}: Contenido principal organizado por temas
- Diapositiva ${slideCount - 1}: Resumen o puntos clave
- Diapositiva ${slideCount}: Conclusiones y preguntas

Cada diapositiva debe tener:
- Título claro y descriptivo
- 3-5 puntos clave como bulletPoints
- Descripción de imagen relevante para ilustrar el concepto
- Notas para el presentador con información adicional`
      : `Generate a presentation of ${slideCount} slides about the topic "${topic}".${subjectContext}${courseContext}

Style: ${styleDescriptions[style]}

Respond ONLY with a valid JSON with this exact structure:
{
  "title": "Presentation title",
  "topic": "${topic}",
  "slides": [...],
  "summary": "Brief summary of the presentation"
}`;

    const response = await generateContent(prompt, {
      systemPrompt,
      temperature: 0.7,
      maxTokens: 6000,
      jsonMode: true,
    });

    // Limpiar y parsear el JSON
    let cleanJson = response.trim();
    if (cleanJson.startsWith('```json')) {
      cleanJson = cleanJson.slice(7);
    }
    if (cleanJson.startsWith('```')) {
      cleanJson = cleanJson.slice(3);
    }
    if (cleanJson.endsWith('```')) {
      cleanJson = cleanJson.slice(0, -3);
    }
    cleanJson = cleanJson.trim();

    let slidesData;
    try {
      slidesData = JSON.parse(cleanJson);
    } catch (parseError) {
      console.error('[generate-slides] JSON parse error:', parseError);
      const jsonMatch = cleanJson.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        slidesData = JSON.parse(jsonMatch[0]);
      } else {
        throw new Error('Invalid JSON response from AI');
      }
    }

    console.log(`[generate-slides] Slides generated successfully. Count: ${slidesData.slides?.length || 0}`);

    return NextResponse.json({
      ...slidesData,
      success: true,
    });

  } catch (error) {
    console.error('[generate-slides] Error:', error);
    return NextResponse.json(
      { 
        error: error instanceof Error ? error.message : 'Failed to generate slides',
        success: false 
      },
      { status: 500 }
    );
  }
}
