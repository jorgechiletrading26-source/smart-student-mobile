// Flow de generación de resúmenes con IA real
import { generateContent, getAIStatus } from '@/lib/ai-client';

export interface GenerateSummaryInput {
  topic: string;
  subject: string;
  grade: string;
  depth?: string;
  language?: string;
  includeKeyPoints?: boolean;
}

export interface SummaryOutput {
  title: string;
  content: string;
  keyPoints: string[];
}

export async function generateSummary(input: GenerateSummaryInput): Promise<SummaryOutput> {
  const { topic, subject, grade, depth = 'medium', language = 'es', includeKeyPoints = true } = input;
  
  console.log("[AI Flow] generateSummary called with:", { topic, subject, grade, depth, language });
  
  // Verificar si hay IA configurada
  const aiStatus = getAIStatus();
  if (!aiStatus.configured) {
    console.warn("[AI Flow] No AI provider configured, returning placeholder");
    return {
      title: `Resumen de ${topic}`,
      content: "La IA no está configurada. Por favor configure OPENROUTER_API_KEY o GOOGLE_AI_API_KEY.",
      keyPoints: ["Configure las variables de entorno de IA"]
    };
  }

  const systemPrompt = language === 'es'
    ? `Eres un profesor experto en crear resúmenes educativos claros y completos en español.
       Adapta el contenido al nivel educativo del estudiante: ${grade}.
       Usa un lenguaje accesible pero preciso.`
    : `You are an expert teacher in creating clear educational summaries in English.
       Adapt content to the student's level: ${grade}.`;

  const keyPointsInstruction = includeKeyPoints
    ? (language === 'es'
      ? '\n\nAl final, incluye una sección "## Puntos Clave" con 5-7 conceptos importantes.'
      : '\n\nAt the end, include a "## Key Points" section with 5-7 important concepts.')
    : '';

  const prompt = language === 'es'
    ? `Genera un resumen educativo sobre "${topic}" para la asignatura "${subject}".
       Nivel educativo: ${grade}
       Profundidad: ${depth}
       
       El resumen debe:
       1. Comenzar con una introducción clara
       2. Desarrollar los conceptos principales
       3. Incluir definiciones importantes
       4. Proporcionar ejemplos relevantes${keyPointsInstruction}
       
       Usa formato Markdown.`
    : `Generate an educational summary about "${topic}" for "${subject}".
       Educational level: ${grade}
       Depth: ${depth}${keyPointsInstruction}`;

  try {
    const content = await generateContent(prompt, {
      systemPrompt,
      temperature: 0.7,
      maxTokens: 4096,
    });

    // Extraer puntos clave si se solicitaron
    let keyPoints: string[] = [];
    if (includeKeyPoints) {
      const keyPointsMatch = content.match(/##\s*(Puntos Clave|Key Points)\s*\n([\s\S]*?)(?:\n##|$)/i);
      if (keyPointsMatch) {
        keyPoints = keyPointsMatch[2]
          .split('\n')
          .filter(line => line.trim().startsWith('-') || line.trim().startsWith('*'))
          .map(line => line.replace(/^[-*]\s*/, '').trim())
          .filter(point => point.length > 0);
      }
    }

    return {
      title: `Resumen: ${topic}`,
      content,
      keyPoints
    };
  } catch (error) {
    console.error("[AI Flow] Error generating summary:", error);
    throw error;
  }
}

