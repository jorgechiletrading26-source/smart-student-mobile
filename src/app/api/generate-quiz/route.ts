import { NextRequest, NextResponse } from 'next/server';
import { generateContent, useOpenRouter } from '@/lib/ai-client';

export const runtime = 'nodejs';
export const maxDuration = 60;

interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctAnswer: number;
  explanation?: string;
}

interface QuizRequest {
  topic: string;
  subject?: string;
  course?: string;
  language?: string;
  numberOfQuestions?: number;
  difficulty?: 'easy' | 'medium' | 'hard';
}

export async function POST(request: NextRequest) {
  try {
    const body: QuizRequest = await request.json();
    const { 
      topic, 
      subject, 
      course, 
      language = 'es', 
      numberOfQuestions = 10,
      difficulty = 'medium' 
    } = body;

    if (!topic) {
      return NextResponse.json(
        { error: 'Topic is required' },
        { status: 400 }
      );
    }

    console.log(`[generate-quiz] Request received:`, { topic, subject, course, language, numberOfQuestions, difficulty });
    console.log(`[generate-quiz] Using provider: ${useOpenRouter ? 'OpenRouter' : 'Google AI'}`);

    const difficultyMap = {
      easy: language === 'es' ? 'fácil' : 'easy',
      medium: language === 'es' ? 'intermedia' : 'medium',
      hard: language === 'es' ? 'difícil' : 'hard',
    };

    const systemPrompt = language === 'es'
      ? `Eres un profesor experto en crear cuestionarios educativos de alta calidad en español.
         Genera preguntas claras, precisas y educativamente relevantes.
         Responde SIEMPRE en formato JSON válido.`
      : `You are an expert teacher in creating high-quality educational quizzes in English.
         Generate clear, precise, and educationally relevant questions.
         ALWAYS respond in valid JSON format.`;

    const courseContext = course ? (language === 'es'
      ? `\nNivel educativo: ${course}.`
      : `\nEducational level: ${course}.`) : '';

    const subjectContext = subject ? (language === 'es'
      ? `\nAsignatura: ${subject}.`
      : `\nSubject: ${subject}.`) : '';

    const prompt = language === 'es'
      ? `Genera un cuestionario de ${numberOfQuestions} preguntas de opción múltiple sobre el tema "${topic}".${subjectContext}${courseContext}

Dificultad: ${difficultyMap[difficulty]}

Responde ÚNICAMENTE con un JSON válido con esta estructura exacta:
{
  "title": "Cuestionario: ${topic}",
  "questions": [
    {
      "id": "1",
      "question": "Texto de la pregunta",
      "options": ["Opción A", "Opción B", "Opción C", "Opción D"],
      "correctAnswer": 0,
      "explanation": "Explicación breve de por qué esta es la respuesta correcta"
    }
  ]
}

Cada pregunta debe tener exactamente 4 opciones.
El campo correctAnswer es el índice (0-3) de la opción correcta.
Las preguntas deben ser variadas y cubrir diferentes aspectos del tema.
Incluye explicaciones educativas para cada respuesta correcta.`
      : `Generate a quiz of ${numberOfQuestions} multiple-choice questions about the topic "${topic}".${subjectContext}${courseContext}

Difficulty: ${difficultyMap[difficulty]}

Respond ONLY with a valid JSON with this exact structure:
{
  "title": "Quiz: ${topic}",
  "questions": [
    {
      "id": "1",
      "question": "Question text",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctAnswer": 0,
      "explanation": "Brief explanation of why this is the correct answer"
    }
  ]
}

Each question must have exactly 4 options.
The correctAnswer field is the index (0-3) of the correct option.
Questions should be varied and cover different aspects of the topic.
Include educational explanations for each correct answer.`;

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

    let quizData;
    try {
      quizData = JSON.parse(cleanJson);
    } catch (parseError) {
      console.error('[generate-quiz] JSON parse error:', parseError);
      const jsonMatch = cleanJson.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        quizData = JSON.parse(jsonMatch[0]);
      } else {
        throw new Error('Invalid JSON response from AI');
      }
    }

    console.log(`[generate-quiz] Quiz generated successfully. Questions: ${quizData.questions?.length || 0}`);

    return NextResponse.json({
      ...quizData,
      success: true,
    });

  } catch (error) {
    console.error('[generate-quiz] Error:', error);
    return NextResponse.json(
      { 
        error: error instanceof Error ? error.message : 'Failed to generate quiz',
        success: false 
      },
      { status: 500 }
    );
  }
}
