// Stub para versión móvil - generate-evaluation-content

export interface GenerateEvaluationInput {
  topic: string;
  subject: string;
  grade: string;
  evaluationType?: string;
}

export interface EvaluationOutput {
  title: string;
  instructions: string;
  questions: Array<{
    question: string;
    type: string;
    options?: string[];
    correctAnswer?: string;
    points: number;
  }>;
  totalPoints: number;
}

export async function generateEvaluationContent(input: GenerateEvaluationInput): Promise<EvaluationOutput> {
  console.log("[Mobile] generateEvaluationContent called with:", input);
  return {
    title: `Evaluación de ${input.topic}`,
    instructions: "Responde las siguientes preguntas",
    questions: [
      {
        question: "Pregunta de ejemplo",
        type: "multiple_choice",
        options: ["A", "B", "C", "D"],
        correctAnswer: "A",
        points: 10
      }
    ],
    totalPoints: 10
  };
}

