// Stub para versión móvil - generate-quiz

export interface GenerateQuizInput {
  topic: string;
  subject: string;
  grade: string;
  numberOfQuestions?: number;
  difficulty?: string;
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
  console.log("[Mobile] generateQuiz called with:", input);
  return {
    title: `Quiz de ${input.topic}`,
    questions: [
      {
        id: "1",
        question: "Pregunta de ejemplo 1",
        options: ["Opción A", "Opción B", "Opción C", "Opción D"],
        correctAnswer: 0,
        explanation: "Explicación de ejemplo"
      }
    ]
  };
}

