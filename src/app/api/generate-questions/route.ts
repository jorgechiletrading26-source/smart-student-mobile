import { NextRequest, NextResponse } from 'next/server';
import { generateContent, useOpenRouter } from '@/lib/ai-client';

export const runtime = 'nodejs';
export const maxDuration = 60;

interface QuestionsRequest {
  topic: string;
  subject?: string;
  course?: string;
  language?: string;
  questionCount?: number;
  questionType?: 'open' | 'closed' | 'mixed';
  context?: string;
}

export async function POST(request: NextRequest) {
  try {
    const body: QuestionsRequest = await request.json();
    const { 
      topic, 
      subject, 
      course, 
      language = 'es', 
      questionCount = 5,
      questionType = 'mixed',
      context
    } = body;

    if (!topic) {
      return NextResponse.json(
        { error: 'Topic is required' },
        { status: 400 }
      );
    }

    console.log(`[generate-questions] Request received:`, { topic, subject, course, language, questionCount, questionType });
    console.log(`[generate-questions] Using provider: ${useOpenRouter ? 'OpenRouter' : 'Google AI'}`);

    const systemPrompt = language === 'es'
      ? `Eres un profesor experto en crear preguntas educativas que fomentan el pensamiento crítico.
         Genera preguntas claras y estimulantes que ayuden al aprendizaje.
         Responde SIEMPRE en formato JSON válido.`
      : `You are an expert teacher in creating educational questions that foster critical thinking.
         Generate clear and stimulating questions that help learning.
         ALWAYS respond in valid JSON format.`;

    const courseContext = course ? (language === 'es'
      ? `\nNivel educativo: ${course}.`
      : `\nEducational level: ${course}.`) : '';

    const subjectContext = subject ? (language === 'es'
      ? `\nAsignatura: ${subject}.`
      : `\nSubject: ${subject}.`) : '';

    const additionalContext = context ? (language === 'es'
      ? `\nContexto adicional: ${context}`
      : `\nAdditional context: ${context}`) : '';

    const typeInstructions = {
      open: language === 'es' 
        ? 'Genera preguntas abiertas que requieran respuestas elaboradas.' 
        : 'Generate open questions that require elaborate answers.',
      closed: language === 'es'
        ? 'Genera preguntas cerradas de opción múltiple.'
        : 'Generate closed multiple-choice questions.',
      mixed: language === 'es'
        ? 'Genera una mezcla de preguntas abiertas y cerradas.'
        : 'Generate a mix of open and closed questions.'
    };

    const prompt = language === 'es'
      ? `Genera ${questionCount} preguntas educativas sobre el tema "${topic}".${subjectContext}${courseContext}${additionalContext}

${typeInstructions[questionType]}

Responde ÚNICAMENTE con un JSON válido con esta estructura exacta:
{
  "topic": "${topic}",
  "questions": [
    {
      "id": "1",
      "question": "Texto de la pregunta",
      "type": "open",
      "suggestedAnswer": "Respuesta sugerida o guía para evaluar",
      "hints": ["Pista 1", "Pista 2"]
    },
    {
      "id": "2",
      "question": "Pregunta de opción múltiple",
      "type": "multiple_choice",
      "options": ["Opción A", "Opción B", "Opción C", "Opción D"],
      "correctAnswer": 0,
      "explanation": "Explicación de la respuesta"
    }
  ]
}

Las preguntas deben ser variadas en dificultad y estilo.
Para preguntas abiertas, incluye pistas y respuestas sugeridas.
Para preguntas cerradas, incluye explicaciones de la respuesta correcta.`
      : `Generate ${questionCount} educational questions about the topic "${topic}".${subjectContext}${courseContext}${additionalContext}

${typeInstructions[questionType]}

Respond ONLY with a valid JSON with this exact structure:
{
  "topic": "${topic}",
  "questions": [...]
}`;

    const response = await generateContent(prompt, {
      systemPrompt,
      temperature: 0.7,
      maxTokens: 4096,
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

    let questionsData;
    try {
      questionsData = JSON.parse(cleanJson);
    } catch (parseError) {
      console.error('[generate-questions] JSON parse error:', parseError);
      const jsonMatch = cleanJson.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        questionsData = JSON.parse(jsonMatch[0]);
      } else {
        throw new Error('Invalid JSON response from AI');
      }
    }

    console.log(`[generate-questions] Questions generated successfully. Count: ${questionsData.questions?.length || 0}`);

    return NextResponse.json({
      ...questionsData,
      success: true,
    });

  } catch (error) {
    console.error('[generate-questions] Error:', error);
    return NextResponse.json(
      { 
        error: error instanceof Error ? error.message : 'Failed to generate questions',
        success: false 
      },
      { status: 500 }
    );
  }
}
