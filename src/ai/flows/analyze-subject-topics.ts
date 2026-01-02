// Stub para versión móvil - Las funciones de IA se ejecutarán a través de API externa

export interface AnalyzeSubjectTopicsInput {
  subject: string;
  grade: string;
  unit?: string;
}

export interface TopicAnalysis {
  topics: string[];
  description: string;
  suggestedActivities: string[];
}

export async function analyzeSubjectTopics(input: AnalyzeSubjectTopicsInput): Promise<TopicAnalysis> {
  // En la versión móvil, esto debería llamar a una API externa
  // Por ahora retornamos datos mock
  console.log("[Mobile] analyzeSubjectTopics called with:", input);
  return {
    topics: ["Tema 1", "Tema 2", "Tema 3"],
    description: `Análisis de ${input.subject} para ${input.grade}`,
    suggestedActivities: ["Actividad 1", "Actividad 2"],
  };
}

