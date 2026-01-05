import { NextRequest, NextResponse } from 'next/server';
import { generateContent, useOpenRouter } from '@/lib/ai-client';

export const runtime = 'nodejs';
export const maxDuration = 60;

interface EvaluationQuestion {
  id: string;
  question: string;
  type: 'multiple_choice' | 'true_false' | 'multiple_select';
  options: string[];
  correctAnswer: number | number[];
  explanation: string;
  points: number;
}

interface EvaluationRequest {
  topic: string;
  subject?: string;
  course?: string;
  language?: string;
  questionCount?: number;
  evaluationType?: string;
}

export async function POST(request: NextRequest) {
  try {
    const body: EvaluationRequest = await request.json();
    const { 
      topic, 
      subject, 
      course, 
      language = 'es', 
      questionCount = 15,
      evaluationType = 'mixed'
    } = body;

    if (!topic) {
      return NextResponse.json(
        { error: 'Topic is required' },
        { status: 400 }
      );
    }

    console.log(`[generate-evaluation] Request received:`, { topic, subject, course, language, questionCount });
    console.log(`[generate-evaluation] Using provider: ${useOpenRouter ? 'OpenRouter' : 'Google AI'}`);

    const systemPrompt = language === 'es'
      ? `Eres un profesor experto en crear evaluaciones educativas completas y rigurosas en español.
         Genera preguntas variadas que evalúen comprensión, análisis y aplicación del conocimiento.
         Responde SIEMPRE en formato JSON válido.`
      : `You are an expert teacher in creating comprehensive and rigorous educational evaluations in English.
         Generate varied questions that evaluate understanding, analysis, and application of knowledge.
         ALWAYS respond in valid JSON format.`;

    const courseContext = course ? (language === 'es'
      ? `\nNivel educativo: ${course}.`
      : `\nEducational level: ${course}.`) : '';

    const subjectContext = subject ? (language === 'es'
      ? `\nAsignatura: ${subject}.`
      : `\nSubject: ${subject}.`) : '';

    const prompt = language === 'es'
      ? `Genera una evaluación educativa de ${questionCount} preguntas sobre el tema "${topic}".${subjectContext}${courseContext}

La evaluación debe incluir una mezcla de:
- Preguntas de verdadero/falso (tipo: "true_false")
- Preguntas de selección múltiple con una respuesta (tipo: "multiple_choice")
- Preguntas de selección múltiple con varias respuestas correctas (tipo: "multiple_select")

Responde ÚNICAMENTE con un JSON válido con esta estructura exacta:
{
  "title": "Evaluación: ${topic}",
  "instructions": "Instrucciones claras para el estudiante",
  "totalPoints": 100,
  "questions": [
    {
      "id": "1",
      "question": "Texto de la pregunta",
      "type": "multiple_choice",
      "options": ["Opción A", "Opción B", "Opción C", "Opción D"],
      "correctAnswer": 0,
      "explanation": "Explicación de la respuesta correcta",
      "points": 5
    },
    {
      "id": "2",
      "question": "¿Verdadero o Falso: afirmación?",
      "type": "true_false",
      "options": ["Verdadero", "Falso"],
      "correctAnswer": 0,
      "explanation": "Explicación",
      "points": 5
    },
    {
      "id": "3",
      "question": "Selecciona todas las opciones correctas",
      "type": "multiple_select",
      "options": ["Opción A", "Opción B", "Opción C", "Opción D"],
      "correctAnswer": [0, 2],
      "explanation": "Explicación",
      "points": 10
    }
  ]
}

Para "true_false": correctAnswer es 0 (Verdadero) o 1 (Falso)
Para "multiple_choice": correctAnswer es el índice (0-3) de la opción correcta
Para "multiple_select": correctAnswer es un array de índices de las opciones correctas

Distribuye los puntos de manera que sumen aproximadamente ${questionCount * 6} puntos.
Las preguntas deben ser progresivamente más complejas.`
      : `Generate an educational evaluation of ${questionCount} questions about the topic "${topic}".${subjectContext}${courseContext}

The evaluation should include a mix of:
- True/false questions (type: "true_false")
- Multiple choice questions with one answer (type: "multiple_choice")
- Multiple choice questions with several correct answers (type: "multiple_select")

Respond ONLY with a valid JSON with this exact structure:
{
  "title": "Evaluation: ${topic}",
  "instructions": "Clear instructions for the student",
  "totalPoints": 100,
  "questions": [
    {
      "id": "1",
      "question": "Question text",
      "type": "multiple_choice",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctAnswer": 0,
      "explanation": "Explanation of the correct answer",
      "points": 5
    }
  ]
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

    let evaluationData;
    try {
      evaluationData = JSON.parse(cleanJson);
    } catch (parseError) {
      console.error('[generate-evaluation] JSON parse error:', parseError);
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
        (sum: number, q: EvaluationQuestion) => sum + (q.points || 5), 
        0
      );
    }

    console.log(`[generate-evaluation] Evaluation generated successfully. Questions: ${evaluationData.questions?.length || 0}`);

    return NextResponse.json({
      ...evaluationData,
      success: true,
    });

  } catch (error) {
    console.error('[generate-evaluation] Error:', error);
    return NextResponse.json(
      { 
        error: error instanceof Error ? error.message : 'Failed to generate evaluation',
        success: false 
      },
      { status: 500 }
    );
  }
}
