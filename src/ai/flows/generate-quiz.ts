// Flow de generación de cuestionarios con IA real
import { generateContent, getAIStatus } from '@/lib/ai-client';

export interface GenerateQuizInput {
  topic: string;
  subject: string;
  grade: string;
  numberOfQuestions?: number;
  difficulty?: string;
  language?: string;
}

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctAnswer: number;
  explanation?: string;
}

export interface QuizOutput {
  title: string;
  questions: QuizQuestion[];
}

export async function generateQuiz(input: GenerateQuizInput): Promise<QuizOutput> {
  const { 
    topic, 
    subject, 
    grade, 
    numberOfQuestions = 10, 
    difficulty = 'medium',
    language = 'es' 
  } = input;
  
  console.log("[AI Flow] generateQuiz called with:", { topic, subject, grade, numberOfQuestions, difficulty });
  
  // Verificar si hay IA configurada
  const aiStatus = getAIStatus();
  if (!aiStatus.configured) {
    console.warn("[AI Flow] No AI provider configured, returning placeholder");
    return {
      title: `Quiz de ${topic}`,
      questions: [{
        id: "1",
        question: "La IA no está configurada. Por favor configure las variables de entorno.",
        options: ["Configurar IA", "Opción B", "Opción C", "Opción D"],
        correctAnswer: 0,
        explanation: "Configure OPENROUTER_API_KEY o GOOGLE_AI_API_KEY"
      }]
    };
  }

  const systemPrompt = language === 'es'
    ? `Eres un profesor experto en crear cuestionarios educativos de alta calidad en español.
       Genera preguntas claras, precisas y educativamente relevantes para el nivel: ${grade}.
       Responde SIEMPRE en formato JSON válido.`
    : `You are an expert teacher creating high-quality educational quizzes in English.
       Level: ${grade}. ALWAYS respond in valid JSON format.`;

  const prompt = language === 'es'
    ? `Genera un cuestionario de ${numberOfQuestions} preguntas de opción múltiple sobre "${topic}" para "${subject}".
       Dificultad: ${difficulty}
       
       Responde ÚNICAMENTE con JSON válido:
       {
         "title": "Cuestionario: ${topic}",
         "questions": [
           {
             "id": "1",
             "question": "Texto de la pregunta",
             "options": ["Opción A", "Opción B", "Opción C", "Opción D"],
             "correctAnswer": 0,
             "explanation": "Explicación de la respuesta correcta"
           }
         ]
       }
       
       Cada pregunta debe tener 4 opciones. correctAnswer es el índice (0-3).`
    : `Generate a quiz of ${numberOfQuestions} multiple-choice questions about "${topic}" for "${subject}".
       Difficulty: ${difficulty}. Respond ONLY with valid JSON.`;

  try {
    const response = await generateContent(prompt, {
      systemPrompt,
      temperature: 0.7,
      maxTokens: 4096,
      jsonMode: true,
    });

    // Parsear JSON
    let cleanJson = response.trim();
    if (cleanJson.startsWith('```json')) cleanJson = cleanJson.slice(7);
    if (cleanJson.startsWith('```')) cleanJson = cleanJson.slice(3);
    if (cleanJson.endsWith('```')) cleanJson = cleanJson.slice(0, -3);
    cleanJson = cleanJson.trim();

    const quizData = JSON.parse(cleanJson);
    
    return {
      title: quizData.title || `Quiz: ${topic}`,
      questions: quizData.questions || []
    };
  } catch (error) {
    console.error("[AI Flow] Error generating quiz:", error);
    throw error;
  }
}

