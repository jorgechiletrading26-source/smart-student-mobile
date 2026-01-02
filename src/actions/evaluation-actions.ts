// Stub para versión móvil - evaluation-actions

export interface EvaluationInput {
  topic: string;
  subject: string;
  grade: string;
  type?: string;
  numberOfQuestions?: number;
}

export interface EvaluationQuestion {
  id: string;
  question: string;
  type: string;
  options?: string[];
  correctAnswer?: string;
  points: number;
}

export interface Evaluation {
  id: string;
  title: string;
  instructions: string;
  questions: EvaluationQuestion[];
  totalPoints: number;
}

export interface EvaluationResult {
  score: number;
  total: number;
  percentage: number;
  feedback: string;
}

export async function generateEvaluationAction(input: EvaluationInput): Promise<Evaluation> {
  console.log("[Mobile] generateEvaluationAction called with:", input);
  return {
    id: "eval-" + Date.now(),
    title: `Evaluación de ${input.topic}`,
    instructions: "Responde las siguientes preguntas cuidadosamente",
    questions: [
      {
        id: "q1",
        question: "Pregunta de ejemplo sobre " + input.topic,
        type: "multiple_choice",
        options: ["Opción A", "Opción B", "Opción C", "Opción D"],
        correctAnswer: "A",
        points: 10
      }
    ],
    totalPoints: 10
  };
}

export async function submitEvaluationAction(
  evaluationId: string, 
  answers: Record<string, string>
): Promise<EvaluationResult> {
  console.log("[Mobile] submitEvaluationAction called:", { evaluationId, answers });
  return {
    score: 8,
    total: 10,
    percentage: 80,
    feedback: "¡Buen trabajo! Has respondido correctamente la mayoría de las preguntas."
  };
}

export async function generateEvaluation(input: EvaluationInput): Promise<Evaluation> {
  return generateEvaluationAction(input);
}

