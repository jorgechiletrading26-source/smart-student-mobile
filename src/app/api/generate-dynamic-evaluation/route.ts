import { NextRequest, NextResponse } from 'next/server';
import { generateContent, useOpenRouter } from '@/lib/ai-client';

export const runtime = 'nodejs';
export const maxDuration = 60;

interface DynamicEvaluationRequest {
  topic: string;
  subject?: string;
  course?: string;
  language?: string;
  questionCount?: number;
  pdfContent?: string;
  difficulty?: 'easy' | 'medium' | 'hard';
  evaluationType?: string;
}

export async function POST(request: NextRequest) {
  try {
    const body: DynamicEvaluationRequest = await request.json();
    const { 
      topic, 
      subject, 
      course, 
      language = 'es', 
      questionCount = 15,
      pdfContent,
      difficulty = 'medium',
      evaluationType = 'mixed'
    } = body;

    if (!topic && !pdfContent) {
      return NextResponse.json(
        { error: 'Topic or PDF content is required' },
        { status: 400 }
      );
    }

    console.log(`[generate-dynamic-evaluation] Request received:`, { 
      topic, 
      subject, 
      course, 
      language, 
      questionCount,
      hasPdfContent: !!pdfContent,
      difficulty 
    });
    console.log(`[generate-dynamic-evaluation] Using provider: ${useOpenRouter ? 'OpenRouter' : 'Google AI'}`);

    const difficultyMap = {
      easy: language === 'es' ? 'básica' : 'basic',
      medium: language === 'es' ? 'intermedia' : 'intermediate',
      hard: language === 'es' ? 'avanzada' : 'advanced',
    };

    const systemPrompt = language === 'es'
      ? `Eres un profesor experto en crear evaluaciones educativas personalizadas y adaptativas en español.
         Analiza el contenido proporcionado y genera preguntas que evalúen diferentes niveles cognitivos.
         Responde SIEMPRE en formato JSON válido.`
      : `You are an expert teacher in creating personalized and adaptive educational evaluations in English.
         Analyze the provided content and generate questions that evaluate different cognitive levels.
         ALWAYS respond in valid JSON format.`;

    const courseContext = course ? (language === 'es'
      ? `\nNivel educativo: ${course}.`
      : `\nEducational level: ${course}.`) : '';

    const subjectContext = subject ? (language === 'es'
      ? `\nAsignatura: ${subject}.`
      : `\nSubject: ${subject}.`) : '';

    const contentContext = pdfContent 
      ? (language === 'es'
        ? `\n\nContenido del material de estudio:\n${pdfContent.substring(0, 8000)}`
        : `\n\nStudy material content:\n${pdfContent.substring(0, 8000)}`)
      : '';

    const prompt = language === 'es'
      ? `Genera una evaluación dinámica de ${questionCount} preguntas sobre el tema "${topic || 'el contenido proporcionado'}".${subjectContext}${courseContext}${contentContext}

Dificultad: ${difficultyMap[difficulty]}

La evaluación debe incluir una mezcla equilibrada de:
- 30% Preguntas de verdadero/falso (tipo: "true_false")
- 50% Preguntas de selección múltiple con una respuesta (tipo: "multiple_choice")
- 20% Preguntas de selección múltiple con varias respuestas correctas (tipo: "multiple_select")

Responde ÚNICAMENTE con un JSON válido con esta estructura exacta:
{
  "title": "Evaluación: ${topic || 'Contenido Personalizado'}",
  "instructions": "Lee cada pregunta cuidadosamente y selecciona la respuesta correcta.",
  "difficulty": "${difficulty}",
  "totalPoints": 100,
  "questions": [
    {
      "id": "1",
      "question": "Texto de la pregunta",
      "type": "multiple_choice",
      "options": ["Opción A", "Opción B", "Opción C", "Opción D"],
      "correctAnswer": 0,
      "explanation": "Explicación detallada de la respuesta correcta",
      "points": 5,
      "difficulty": "medium"
    }
  ]
}

Para "true_false": correctAnswer es 0 (Verdadero) o 1 (Falso), options siempre ["Verdadero", "Falso"]
Para "multiple_choice": correctAnswer es el índice (0-3) de la opción correcta
Para "multiple_select": correctAnswer es un array de índices [0, 2] de las opciones correctas

Las preguntas deben:
1. Evaluar comprensión lectora y conceptual
2. Incluir análisis y aplicación práctica
3. Ser progresivamente más desafiantes
4. Basarse en el contenido proporcionado si está disponible`
      : `Generate a dynamic evaluation of ${questionCount} questions about "${topic || 'the provided content'}".${subjectContext}${courseContext}${contentContext}

Difficulty: ${difficultyMap[difficulty]}

Respond ONLY with a valid JSON with this structure.`;

    const response = await generateContent(prompt, {
      systemPrompt,
      temperature: 0.7,
      maxTokens: 8000,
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

    let evaluationData;
    try {
      evaluationData = JSON.parse(cleanJson);
    } catch (parseError) {
      console.error('[generate-dynamic-evaluation] JSON parse error:', parseError);
      const jsonMatch = cleanJson.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        evaluationData = JSON.parse(jsonMatch[0]);
      } else {
        throw new Error('Invalid JSON response from AI');
      }
    }

    // Calcular puntos totales si no están presentes
    if (evaluationData.questions && !evaluationData.totalPoints) {
      evaluationData.totalPoints = evaluationData.questions.reduce(
        (sum: number, q: { points?: number }) => sum + (q.points || 5), 
        0
      );
    }

    console.log(`[generate-dynamic-evaluation] Evaluation generated successfully. Questions: ${evaluationData.questions?.length || 0}`);

    return NextResponse.json({
      ...evaluationData,
      success: true,
    });

  } catch (error) {
    console.error('[generate-dynamic-evaluation] Error:', error);
    return NextResponse.json(
      { 
        error: error instanceof Error ? error.message : 'Failed to generate dynamic evaluation',
        success: false 
      },
      { status: 500 }
    );
  }
}
