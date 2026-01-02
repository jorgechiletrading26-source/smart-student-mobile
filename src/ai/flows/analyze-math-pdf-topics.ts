// Stub para versión móvil - analyze-math-pdf-topics

export interface AnalyzeMathPdfInput {
  pdfContent: string;
  grade: string;
}

export interface MathPdfAnalysis {
  topics: string[];
  exercises: string[];
  difficulty: string;
}

export async function analyzeMathPdfTopics(input: AnalyzeMathPdfInput): Promise<MathPdfAnalysis> {
  console.log("[Mobile] analyzeMathPdfTopics called with:", input);
  return {
    topics: ["Álgebra", "Geometría"],
    exercises: ["Ejercicio 1", "Ejercicio 2"],
    difficulty: "Intermedio"
  };
}

