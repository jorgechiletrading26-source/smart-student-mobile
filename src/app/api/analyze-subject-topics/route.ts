import { NextRequest, NextResponse } from 'next/server';
import { generateContent, useOpenRouter } from '@/lib/ai-client';
import { bookPDFs } from '@/lib/books-data';
import { generateTopicContent } from '@/lib/pdf-content-generator';

export const runtime = 'nodejs';
export const maxDuration = 60;

interface AnalyzeRequest {
  courseName: string;
  subjectName: string;
  language?: string;
}

interface TopicDescription {
  description: string;
  keyPoints: string[];
}

export async function POST(request: NextRequest) {
  try {
    const body: AnalyzeRequest = await request.json();
    const { courseName, subjectName, language = 'es' } = body;

    if (!courseName || !subjectName) {
      return NextResponse.json(
        { error: 'courseName and subjectName are required' },
        { status: 400 }
      );
    }

    console.log(`[analyze-subject-topics] Request received:`, { courseName, subjectName, language });
    console.log(`[analyze-subject-topics] Using provider: ${useOpenRouter ? 'OpenRouter' : 'Google AI'}`);

    // Buscar el libro correspondiente
    const book = bookPDFs.find(b => 
      b.course.toLowerCase() === courseName.toLowerCase() && 
      b.subject.toLowerCase() === subjectName.toLowerCase()
    );

    const bookTitle = book?.title || `${subjectName} - ${courseName}`;

    // Intentar obtener contenido predefinido del generador de contenido PDF
    let contextContent = '';
    try {
      const predefinedContent = generateTopicContent(subjectName, '', courseName);
      if (predefinedContent && predefinedContent.length > 100) {
        contextContent = predefinedContent.substring(0, 3000);
        console.log(`[analyze-subject-topics] Using predefined content: ${contextContent.length} chars`);
      }
    } catch (e) {
      console.log('[analyze-subject-topics] No predefined content available');
    }

    const systemPrompt = language === 'es'
      ? `Eres un experto en currículum educativo chileno. Tu tarea es analizar una asignatura y curso específico
         para identificar los temas principales que se enseñan según el plan de estudios oficial.
         Debes responder SIEMPRE en formato JSON válido.`
      : `You are an expert in Chilean educational curriculum. Your task is to analyze a specific subject and course
         to identify the main topics taught according to the official curriculum.
         You must ALWAYS respond in valid JSON format.`;

    const contextSection = contextContent 
      ? (language === 'es' 
          ? `\n\nContenido de referencia del libro:\n${contextContent}\n`
          : `\n\nReference content from the book:\n${contextContent}\n`)
      : '';

    const prompt = language === 'es'
      ? `Analiza la asignatura "${subjectName}" para el nivel "${courseName}" del sistema educativo chileno.${contextSection}

Identifica los 8-12 temas principales que se enseñan en esta asignatura para este nivel específico.
Los temas deben ser específicos, relevantes y apropiados para el nivel educativo.

Responde ÚNICAMENTE con un JSON válido con esta estructura exacta:
{
  "topics": [
    "Tema 1",
    "Tema 2",
    "Tema 3"
  ],
  "bookTitle": "${bookTitle}",
  "topicDescriptions": {
    "Tema 1": {
      "description": "Descripción breve del tema",
      "keyPoints": ["Punto clave 1", "Punto clave 2", "Punto clave 3"]
    }
  }
}

Los temas deben:
- Ser específicos para ${courseName}
- Cubrir los contenidos fundamentales de ${subjectName}
- Estar ordenados de manera lógica (de básico a más complejo)
- Usar nombres claros y descriptivos en español`
      : `Analyze the subject "${subjectName}" for the "${courseName}" level of the Chilean educational system.${contextSection}

Identify the 8-12 main topics taught in this subject for this specific level.
Topics should be specific, relevant, and appropriate for the educational level.

Respond ONLY with a valid JSON with this exact structure:
{
  "topics": [
    "Topic 1",
    "Topic 2",
    "Topic 3"
  ],
  "bookTitle": "${bookTitle}",
  "topicDescriptions": {
    "Topic 1": {
      "description": "Brief description of the topic",
      "keyPoints": ["Key point 1", "Key point 2", "Key point 3"]
    }
  }
}

Topics should:
- Be specific to ${courseName}
- Cover the fundamental content of ${subjectName}
- Be ordered logically (from basic to more complex)
- Use clear and descriptive names in English`;

    const response = await generateContent(prompt, {
      systemPrompt,
      temperature: 0.5,
      maxTokens: 3000,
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

    let analysisData;
    try {
      analysisData = JSON.parse(cleanJson);
    } catch (parseError) {
      console.error('[analyze-subject-topics] JSON parse error:', parseError);
      // Intentar extraer JSON del texto
      const jsonMatch = cleanJson.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        analysisData = JSON.parse(jsonMatch[0]);
      } else {
        throw new Error('Invalid JSON response from AI');
      }
    }

    // Validar estructura
    if (!analysisData.topics || !Array.isArray(analysisData.topics)) {
      throw new Error('Invalid response structure: missing topics array');
    }

    console.log(`[analyze-subject-topics] Analysis completed. Topics found: ${analysisData.topics.length}`);

    return NextResponse.json({
      topics: analysisData.topics,
      bookTitle: analysisData.bookTitle || bookTitle,
      topicDescriptions: analysisData.topicDescriptions || {},
      success: true,
    });

  } catch (error) {
    console.error('[analyze-subject-topics] Error:', error);
    
    // Devolver temas por defecto según la asignatura para que la app no falle
    const defaultTopics = getDefaultTopics(request);
    
    return NextResponse.json(
      { 
        error: error instanceof Error ? error.message : 'Failed to analyze subject topics',
        success: false,
        topics: defaultTopics,
        bookTitle: '',
        topicDescriptions: {},
      },
      { status: 200 } // Retornamos 200 con datos por defecto para no romper la UI
    );
  }
}

// Temas por defecto para asignaturas comunes
function getDefaultTopics(request: NextRequest): string[] {
  try {
    // Intentar leer el body del request de nuevo puede fallar, usar temas genéricos
    return [
      'Introducción y conceptos básicos',
      'Fundamentos teóricos',
      'Aplicaciones prácticas',
      'Ejercicios y problemas',
      'Evaluación y repaso',
    ];
  } catch {
    return ['Tema general'];
  }
}
