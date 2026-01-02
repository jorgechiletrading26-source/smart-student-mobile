// Stub para versión móvil - generate-summary

export interface GenerateSummaryInput {
  topic: string;
  subject: string;
  grade: string;
  depth?: string;
}

export interface SummaryOutput {
  title: string;
  content: string;
  keyPoints: string[];
}

export async function generateSummary(input: GenerateSummaryInput): Promise<SummaryOutput> {
  console.log("[Mobile] generateSummary called with:", input);
  return {
    title: `Resumen de ${input.topic}`,
    content: "Contenido del resumen generado...",
    keyPoints: ["Punto clave 1", "Punto clave 2", "Punto clave 3"]
  };
}

