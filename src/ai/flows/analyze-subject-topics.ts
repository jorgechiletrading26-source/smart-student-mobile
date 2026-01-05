// Análisis de temas de asignatura usando IA - Funciona tanto en web como en móvil (APK)
import { generateWithAI, isAIConfigured } from '@/lib/ai-config';

export interface AnalyzeSubjectTopicsInput {
  courseName?: string;
  subjectName?: string;
  subject?: string;  // Alias para compatibilidad
  grade?: string;    // Alias para compatibilidad
  unit?: string;
  language?: string;
}

export interface TopicDescription {
  description: string;
  keyPoints: string[];
}

export interface TopicAnalysis {
  topics: string[];
  bookTitle?: string;
  description?: string;
  topicDescriptions?: Record<string, TopicDescription>;
  suggestedActivities?: string[];
}

export async function analyzeSubjectTopics(input: AnalyzeSubjectTopicsInput): Promise<TopicAnalysis> {
  // Normalizar parámetros de entrada (soportar múltiples formatos)
  const courseName = input.courseName || input.grade || '';
  const subjectName = input.subjectName || input.subject || '';
  const language = input.language || 'es';

  console.log("[analyzeSubjectTopics] Starting analysis:", { courseName, subjectName, language });

  if (!courseName || !subjectName) {
    console.warn("[analyzeSubjectTopics] Missing courseName or subjectName");
    return {
      topics: [],
      description: 'Selecciona un curso y asignatura para analizar los temas.',
      suggestedActivities: [],
    };
  }

  // Verificar si la IA está configurada
  if (!isAIConfigured()) {
    console.warn("[analyzeSubjectTopics] AI not configured, using defaults");
    return {
      topics: getDefaultTopicsForSubject(subjectName),
      description: `Temas predeterminados para ${subjectName}.`,
      suggestedActivities: [],
    };
  }

  const bookTitle = `${subjectName} - ${courseName}`;

  // Intentar primero usar la API del servidor (solo funciona en desarrollo web)
  try {
    const apiResult = await tryServerAPI(courseName, subjectName, language);
    if (apiResult) {
      console.log("[analyzeSubjectTopics] Server API returned topics:", apiResult.topics.length);
      return apiResult;
    }
  } catch (e) {
    console.log("[analyzeSubjectTopics] Server API not available, using direct AI call");
  }

  // Si la API del servidor no está disponible (modo móvil), llamar directamente a la IA
  try {
    const systemPrompt = language === 'es'
      ? `Eres un experto en currículum educativo chileno. Tu tarea es analizar una asignatura y curso específico
         para identificar los temas principales que se enseñan según el plan de estudios oficial.
         Debes responder SIEMPRE en formato JSON válido, sin bloques de código markdown.`
      : `You are an expert in Chilean educational curriculum. Your task is to analyze a specific subject and course
         to identify the main topics taught according to the official curriculum.
         You must ALWAYS respond in valid JSON format, without markdown code blocks.`;

    const prompt = language === 'es'
      ? `Analiza la asignatura "${subjectName}" para el nivel "${courseName}" del sistema educativo chileno.

Identifica los 8-12 temas principales que se enseñan en esta asignatura para este nivel específico.
Los temas deben ser específicos, relevantes y apropiados para el nivel educativo.

Responde ÚNICAMENTE con un JSON válido con esta estructura exacta (sin bloques de código):
{
  "topics": [
    "Tema 1",
    "Tema 2",
    "Tema 3"
  ],
  "bookTitle": "${bookTitle}",
  "topicDescriptions": {
    "Tema 1": {
      "description": "Descripción breve del tema",
      "keyPoints": ["Punto clave 1", "Punto clave 2", "Punto clave 3"]
    }
  }
}

Los temas deben:
- Ser específicos para ${courseName}
- Cubrir los contenidos fundamentales de ${subjectName}
- Estar ordenados de manera lógica (de básico a más complejo)
- Usar nombres claros y descriptivos en español`
      : `Analyze the subject "${subjectName}" for the "${courseName}" level of the Chilean educational system.

Identify the 8-12 main topics taught in this subject for this specific level.
Topics should be specific, relevant, and appropriate for the educational level.

Respond ONLY with a valid JSON (no code blocks):
{
  "topics": [
    "Topic 1",
    "Topic 2",
    "Topic 3"
  ],
  "bookTitle": "${bookTitle}",
  "topicDescriptions": {
    "Topic 1": {
      "description": "Brief description of the topic",
      "keyPoints": ["Key point 1", "Key point 2", "Key point 3"]
    }
  }
}

Topics should:
- Be specific to ${courseName}
- Cover the fundamental content of ${subjectName}
- Be ordered logically (from basic to more complex)
- Use clear and descriptive names in English`;

    console.log("[analyzeSubjectTopics] Calling AI directly...");
    
    const response = await generateWithAI(prompt, {
      systemPrompt,
      temperature: 0.5,
      maxTokens: 3000,
    });

    // Limpiar y parsear el JSON
    let cleanJson = response.trim();
    
    // Remover bloques de código markdown si existen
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

    let analysisData;
    try {
      analysisData = JSON.parse(cleanJson);
    } catch (parseError) {
      console.error('[analyzeSubjectTopics] JSON parse error:', parseError);
      // Intentar extraer JSON del texto
      const jsonMatch = cleanJson.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        analysisData = JSON.parse(jsonMatch[0]);
      } else {
        throw new Error('Invalid JSON response from AI');
      }
    }

    // Validar estructura
    if (!analysisData.topics || !Array.isArray(analysisData.topics)) {
      throw new Error('Invalid response structure: missing topics array');
    }

    console.log(`[analyzeSubjectTopics] Analysis completed. Topics found: ${analysisData.topics.length}`);

    return {
      topics: analysisData.topics,
      bookTitle: analysisData.bookTitle || bookTitle,
      topicDescriptions: analysisData.topicDescriptions || {},
      description: `Análisis de ${subjectName} para ${courseName}`,
      suggestedActivities: [],
    };

  } catch (error) {
    console.error("[analyzeSubjectTopics] Error:", error);
    
    // Retornar datos de fallback para no romper la UI
    return {
      topics: getDefaultTopicsForSubject(subjectName),
      description: `Error al analizar ${subjectName}. Usando temas predeterminados.`,
      suggestedActivities: [],
    };
  }
}

// Intentar usar la API del servidor (solo funciona en desarrollo web)
async function tryServerAPI(courseName: string, subjectName: string, language: string): Promise<TopicAnalysis | null> {
  try {
    const response = await fetch('/api/analyze-subject-topics', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        courseName,
        subjectName,
        language,
      }),
    });

    if (!response.ok) {
      return null;
    }

    const data = await response.json();
    
    if (!data.topics || data.topics.length === 0) {
      return null;
    }

    return {
      topics: data.topics,
      bookTitle: data.bookTitle || '',
      topicDescriptions: data.topicDescriptions || {},
      description: `Análisis de ${subjectName} para ${courseName}`,
      suggestedActivities: [],
    };
  } catch {
    return null;
  }
}

// Temas predeterminados por asignatura como fallback
function getDefaultTopicsForSubject(subject: string): string[] {
  const subjectLower = subject.toLowerCase();
  
  if (subjectLower.includes('matemática') || subjectLower.includes('math')) {
    return [
      'Números y operaciones',
      'Álgebra básica',
      'Geometría',
      'Medición',
      'Datos y probabilidades',
      'Resolución de problemas',
    ];
  }
  
  if (subjectLower.includes('lenguaje') || subjectLower.includes('comunicación') || subjectLower.includes('language')) {
    return [
      'Comprensión lectora',
      'Producción de textos',
      'Gramática y ortografía',
      'Vocabulario',
      'Comunicación oral',
      'Literatura',
    ];
  }
  
  if (subjectLower.includes('ciencia') || subjectLower.includes('natural') || subjectLower.includes('science')) {
    return [
      'Seres vivos',
      'Cuerpo humano',
      'Materia y energía',
      'Fuerzas y movimiento',
      'Tierra y universo',
      'Método científico',
    ];
  }
  
  if (subjectLower.includes('historia') || subjectLower.includes('social') || subjectLower.includes('geography')) {
    return [
      'Geografía',
      'Historia de Chile',
      'Formación ciudadana',
      'Economía básica',
      'Cultura y sociedad',
      'Derechos humanos',
    ];
  }
  
  if (subjectLower.includes('inglés') || subjectLower.includes('english')) {
    return [
      'Vocabulary',
      'Grammar',
      'Reading comprehension',
      'Writing',
      'Listening',
      'Speaking',
    ];
  }
  
  // Default para otras asignaturas
  return [
    'Introducción y conceptos básicos',
    'Fundamentos teóricos',
    'Aplicaciones prácticas',
    'Ejercicios y problemas',
    'Proyectos y actividades',
    'Evaluación y repaso',
  ];
}

