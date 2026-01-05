// Flow de generación de evaluaciones con IA real
import { generateContent, getAIStatus } from '@/lib/ai-client';

export interface GenerateEvaluationInput {
  topic: string;
  subject: string;
  grade: string;
  evaluationType?: string;
  questionCount?: number;
  language?: string;
}

export interface EvaluationQuestion {
  id?: string;
  question: string;
  type: string;
  options?: string[];
  correctAnswer?: string | number | number[];
  explanation?: string;
  points: number;
}

export interface EvaluationOutput {
  title: string;
  instructions: string;
  questions: EvaluationQuestion[];
  totalPoints: number;
}

export async function generateEvaluationContent(input: GenerateEvaluationInput): Promise<EvaluationOutput> {
  const { 
    topic, 
    subject, 
    grade, 
    evaluationType = 'mixed',
    questionCount = 15,
    language = 'es'
  } = input;
  
  console.log("[AI Flow] generateEvaluationContent called with:", { topic, subject, grade, evaluationType, questionCount });
  
  // Verificar si hay IA configurada
  const aiStatus = getAIStatus();
  if (!aiStatus.configured) {
    console.warn("[AI Flow] No AI provider configured, returning placeholder");
    return {
      title: `Evaluación de ${topic}`,
      instructions: "La IA no está configurada. Por favor configure las variables de entorno.",
      questions: [{
        question: "Configure OPENROUTER_API_KEY o GOOGLE_AI_API_KEY",
        type: "multiple_choice",
        options: ["Configurar", "B", "C", "D"],
        correctAnswer: "A",
        points: 10
      }],
      totalPoints: 10
    };
  }

  const systemPrompt = language === 'es'
    ? `Eres un profesor experto en crear evaluaciones educativas completas en español.
       Nivel educativo: ${grade}. Responde SIEMPRE en formato JSON válido.`
    : `You are an expert teacher creating comprehensive educational evaluations.
       Level: ${grade}. ALWAYS respond in valid JSON format.`;

  const prompt = language === 'es'
    ? `Genera una evaluación de ${questionCount} preguntas sobre "${topic}" para "${subject}".
       
       Incluye mezcla de:
       - Preguntas de verdadero/falso (type: "true_false")
       - Preguntas de selección múltiple (type: "multiple_choice")
       - Preguntas de selección múltiple con varias respuestas (type: "multiple_select")
       
       Responde ÚNICAMENTE con JSON válido:
       {
         "title": "Evaluación: ${topic}",
         "instructions": "Instrucciones para el estudiante",
         "totalPoints": 100,
         "questions": [
           {
             "id": "1",
             "question": "Texto de la pregunta",
             "type": "multiple_choice",
             "options": ["A", "B", "C", "D"],
             "correctAnswer": 0,
             "explanation": "Explicación",
             "points": 5
           }
         ]
       }`
    : `Generate an evaluation of ${questionCount} questions about "${topic}" for "${subject}".
       Respond ONLY with valid JSON.`;

  try {
    const response = await generateContent(prompt, {
      systemPrompt,
      temperature: 0.7,
      maxTokens: 6000,
      jsonMode: true,
    });

    // Parsear JSON
    let cleanJson = response.trim();
    if (cleanJson.startsWith('```json')) cleanJson = cleanJson.slice(7);
    if (cleanJson.startsWith('```')) cleanJson = cleanJson.slice(3);
    if (cleanJson.endsWith('```')) cleanJson = cleanJson.slice(0, -3);
    cleanJson = cleanJson.trim();

    const evalData = JSON.parse(cleanJson);
    
    // Calcular puntos totales si no están
    const totalPoints = evalData.totalPoints || evalData.questions?.reduce(
      (sum: number, q: EvaluationQuestion) => sum + (q.points || 5), 0
    ) || 100;
    
    return {
      title: evalData.title || `Evaluación: ${topic}`,
      instructions: evalData.instructions || 'Responde las siguientes preguntas',
      questions: evalData.questions || [],
      totalPoints
    };
  } catch (error) {
    console.error("[AI Flow] Error generating evaluation:", error);
    throw error;
  }
}

// Tipo exportado para compatibilidad
export type { EvaluationQuestion };

