/**
 * Servicio de IA para cliente (funciona en APK/browser sin servidor)
 * Llama directamente a las APIs de IA desde el frontend
 */

// Claves de API configuradas en tiempo de build
const OPENROUTER_API_KEY = process.env.NEXT_PUBLIC_OPENROUTER_API_KEY || '';
const GOOGLE_AI_API_KEY = process.env.NEXT_PUBLIC_GOOGLE_AI_API_KEY || process.env.NEXT_PUBLIC_GOOGLE_API_KEY || process.env.NEXT_PUBLIC_GEMINI_API_KEY || '';

const useOpenRouter = !!OPENROUTER_API_KEY && OPENROUTER_API_KEY.length >= 30;
const hasGoogleAI = !!GOOGLE_AI_API_KEY && GOOGLE_AI_API_KEY.length > 0;

console.log('[AI Service Client] Configuration:', {
  useOpenRouter,
  hasGoogleAI,
  activeProvider: useOpenRouter ? 'OpenRouter' : (hasGoogleAI ? 'Google AI' : 'None'),
});

interface GenerateOptions {
  systemPrompt?: string;
  temperature?: number;
  maxTokens?: number;
  jsonMode?: boolean;
}

/**
 * Genera contenido usando OpenRouter API
 */
async function generateWithOpenRouter(prompt: string, options: GenerateOptions): Promise<string> {
  const model = 'openai/gpt-4o-mini';
  
  console.log(`[AI Service Client] OpenRouter request with model: ${model}`);

  const messages = [];
  
  if (options.systemPrompt) {
    messages.push({
      role: 'system',
      content: options.systemPrompt,
    });
  }

  messages.push({
    role: 'user',
    content: prompt,
  });

  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${OPENROUTER_API_KEY}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': 'https://elivas.education',
      'X-Title': 'ELIVAS Education Platform',
    },
    body: JSON.stringify({
      model,
      messages,
      temperature: options.temperature ?? 0.7,
      max_tokens: options.maxTokens ?? 4096,
      ...(options.jsonMode && { response_format: { type: 'json_object' } }),
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error(`[AI Service Client] OpenRouter error: ${response.status} - ${errorText}`);
    
    // Si falla OpenRouter, intentar Google AI como fallback
    if (hasGoogleAI) {
      console.log('[AI Service Client] Falling back to Google AI');
      return generateWithGoogleAI(prompt, options);
    }
    
    throw new Error(`OpenRouter API error: ${response.status}`);
  }

  const data = await response.json();
  return data.choices?.[0]?.message?.content || '';
}

/**
 * Genera contenido usando Google AI (Gemini) API directamente
 */
async function generateWithGoogleAI(prompt: string, options: GenerateOptions): Promise<string> {
  const model = 'gemini-2.0-flash';
  const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${GOOGLE_AI_API_KEY}`;
  
  console.log(`[AI Service Client] Google AI request with model: ${model}`);

  const fullPrompt = options.systemPrompt 
    ? `${options.systemPrompt}\n\n${prompt}`
    : prompt;

  const response = await fetch(apiUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      contents: [{
        parts: [{ text: fullPrompt }]
      }],
      generationConfig: {
        temperature: options.temperature ?? 0.7,
        maxOutputTokens: options.maxTokens ?? 4096,
      }
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error(`[AI Service Client] Google AI error: ${response.status} - ${errorText}`);
    throw new Error(`Google AI API error: ${response.status}`);
  }

  const data = await response.json();
  return data.candidates?.[0]?.content?.parts?.[0]?.text || '';
}

/**
 * Genera contenido usando el proveedor de IA disponible
 */
export async function generateContent(prompt: string, options: GenerateOptions = {}): Promise<string> {
  if (!useOpenRouter && !hasGoogleAI) {
    throw new Error('No hay proveedor de IA configurado. Contacta al administrador.');
  }

  if (useOpenRouter) {
    return generateWithOpenRouter(prompt, options);
  }
  
  return generateWithGoogleAI(prompt, options);
}

/**
 * Verifica si hay un proveedor de IA disponible
 */
export function hasAIProvider(): boolean {
  return useOpenRouter || hasGoogleAI;
}

/**
 * Obtiene el nombre del proveedor activo
 */
export function getActiveProvider(): string {
  if (useOpenRouter) return 'OpenRouter';
  if (hasGoogleAI) return 'Google AI';
  return 'None';
}

// ============ FUNCIONES ESPECÍFICAS DE GENERACIÓN ============

export interface SummaryRequest {
  bookTitle?: string;
  topic: string;
  topicDescription?: string;
  includeKeyPoints?: boolean;
  language?: string;
  course?: string;
}

export interface SummaryResult {
  summary: string;
  keyPoints?: string[];
}

/**
 * Genera un resumen educativo
 */
export async function generateSummary(request: SummaryRequest): Promise<SummaryResult> {
  const { bookTitle, topic, topicDescription, includeKeyPoints, language = 'es', course } = request;

  const systemPrompt = language === 'es' 
    ? `Eres un profesor experto en crear resúmenes educativos claros y completos en español. 
       Adapta el contenido al nivel educativo del estudiante.
       Usa un lenguaje accesible pero preciso.
       Incluye ejemplos prácticos cuando sea apropiado.`
    : `You are an expert teacher in creating clear and comprehensive educational summaries in English.
       Adapt the content to the student's educational level.
       Use accessible but precise language.
       Include practical examples when appropriate.`;

  const courseContext = course ? (language === 'es' 
    ? `\nNivel educativo del estudiante: ${course}. Adapta el contenido a este nivel.`
    : `\nStudent's educational level: ${course}. Adapt the content to this level.`) : '';

  const topicContext = topicDescription 
    ? (language === 'es' 
      ? `\nDescripción del tema: ${topicDescription}`
      : `\nTopic description: ${topicDescription}`)
    : '';

  const keyPointsInstruction = includeKeyPoints 
    ? (language === 'es'
      ? '\n\nAl final, incluye una sección titulada "## Puntos Clave" con una lista de los 5-7 conceptos más importantes.'
      : '\n\nAt the end, include a section titled "## Key Points" with a list of the 5-7 most important concepts.')
    : '';

  const prompt = language === 'es'
    ? `Genera un resumen educativo completo sobre el tema "${topic}"${bookTitle ? ` de la asignatura "${bookTitle}"` : ''}.${courseContext}${topicContext}

El resumen debe:
1. Comenzar con una introducción clara del tema
2. Desarrollar los conceptos principales de forma organizada
3. Incluir definiciones importantes
4. Proporcionar ejemplos cuando sea relevante
5. Usar formato Markdown con títulos y subtítulos apropiados${keyPointsInstruction}

Genera el resumen completo en formato Markdown.`
    : `Generate a comprehensive educational summary about the topic "${topic}"${bookTitle ? ` from the subject "${bookTitle}"` : ''}.${courseContext}${topicContext}

The summary should:
1. Start with a clear introduction to the topic
2. Develop the main concepts in an organized way
3. Include important definitions
4. Provide examples when relevant
5. Use Markdown format with appropriate headings and subheadings${keyPointsInstruction}

Generate the complete summary in Markdown format.`;

  const content = await generateContent(prompt, { systemPrompt, temperature: 0.7 });
  
  // Extraer key points si se solicitaron
  let keyPoints: string[] | undefined;
  if (includeKeyPoints) {
    const keyPointsMatch = content.match(/##\s*(?:Puntos Clave|Key Points)\s*([\s\S]*?)(?=##|$)/i);
    if (keyPointsMatch) {
      const pointsText = keyPointsMatch[1];
      keyPoints = pointsText
        .split('\n')
        .filter(line => line.trim().startsWith('-') || line.trim().startsWith('*') || /^\d+\./.test(line.trim()))
        .map(line => line.replace(/^[\s\-\*\d\.]+/, '').trim())
        .filter(line => line.length > 0);
    }
  }

  return { summary: content, keyPoints };
}

export interface MindMapRequest {
  bookTitle?: string;
  topic: string;
  topicDescription?: string;
  language?: string;
  course?: string;
}

/**
 * Genera un mapa mental en formato JSON
 */
export async function generateMindMap(request: MindMapRequest): Promise<any> {
  const { bookTitle, topic, topicDescription, language = 'es', course } = request;

  const systemPrompt = language === 'es'
    ? `Eres un experto en crear mapas mentales educativos estructurados. 
       Responde SOLO con JSON válido, sin texto adicional.`
    : `You are an expert in creating structured educational mind maps.
       Respond ONLY with valid JSON, no additional text.`;

  const courseContext = course ? (language === 'es'
    ? `\nNivel educativo: ${course}.`
    : `\nEducational level: ${course}.`) : '';

  const topicContext = topicDescription
    ? (language === 'es'
      ? `\nDescripción: ${topicDescription}`
      : `\nDescription: ${topicDescription}`)
    : '';

  const prompt = language === 'es'
    ? `Crea un mapa mental sobre "${topic}"${bookTitle ? ` de "${bookTitle}"` : ''}.${courseContext}${topicContext}

Responde SOLO con este formato JSON exacto:
{
  "title": "Título del tema",
  "nodes": [
    {
      "id": "1",
      "label": "Concepto principal 1",
      "children": [
        { "id": "1.1", "label": "Subconcepto" },
        { "id": "1.2", "label": "Subconcepto" }
      ]
    },
    {
      "id": "2",
      "label": "Concepto principal 2",
      "children": []
    }
  ]
}

Incluye 4-6 conceptos principales con 2-4 subconceptos cada uno.`
    : `Create a mind map about "${topic}"${bookTitle ? ` from "${bookTitle}"` : ''}.${courseContext}${topicContext}

Respond ONLY with this exact JSON format:
{
  "title": "Topic title",
  "nodes": [
    {
      "id": "1",
      "label": "Main concept 1",
      "children": [
        { "id": "1.1", "label": "Subconcept" },
        { "id": "1.2", "label": "Subconcept" }
      ]
    }
  ]
}

Include 4-6 main concepts with 2-4 subconcepts each.`;

  const content = await generateContent(prompt, { systemPrompt, temperature: 0.5 });
  
  // Extraer JSON de la respuesta
  const jsonMatch = content.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    throw new Error('No se pudo generar el mapa mental');
  }
  
  return JSON.parse(jsonMatch[0]);
}

export interface QuizRequest {
  bookTitle?: string;
  topic: string;
  topicDescription?: string;
  questionCount?: number;
  language?: string;
  course?: string;
}

/**
 * Genera un cuestionario con preguntas
 */
export async function generateQuiz(request: QuizRequest): Promise<any> {
  const { bookTitle, topic, topicDescription, questionCount = 10, language = 'es', course } = request;

  const systemPrompt = language === 'es'
    ? `Eres un profesor experto en crear cuestionarios educativos.
       Responde SOLO con JSON válido.`
    : `You are an expert teacher in creating educational quizzes.
       Respond ONLY with valid JSON.`;

  const courseContext = course ? (language === 'es'
    ? `\nNivel: ${course}.`
    : `\nLevel: ${course}.`) : '';

  const prompt = language === 'es'
    ? `Crea EXACTAMENTE ${questionCount} preguntas de opción múltiple sobre "${topic}"${bookTitle ? ` de "${bookTitle}"` : ''}.${courseContext}

IMPORTANTE: Debes generar exactamente ${questionCount} preguntas, ni más ni menos.

Responde SOLO con este JSON:
{
  "questions": [
    {
      "question": "¿Pregunta?",
      "options": ["Opción A", "Opción B", "Opción C", "Opción D"],
      "correctIndex": 0,
      "explanation": "Explicación clara de por qué esta es la respuesta correcta"
    }
  ]
}

Cada pregunta debe tener:
- 4 opciones de respuesta
- Una explicación clara y educativa de por qué la respuesta es correcta`
    : `Create EXACTLY ${questionCount} multiple choice questions about "${topic}"${bookTitle ? ` from "${bookTitle}"` : ''}.${courseContext}

IMPORTANT: You must generate exactly ${questionCount} questions, no more, no less.

Respond ONLY with this JSON:
{
  "questions": [
    {
      "question": "Question?",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctIndex": 0,
      "explanation": "Clear explanation of why this is the correct answer"
    }
  ]
}

Each question must have:
- 4 answer options
- A clear, educational explanation of why the answer is correct`;

  const content = await generateContent(prompt, { systemPrompt, temperature: 0.6 });
  
  const jsonMatch = content.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    throw new Error('No se pudo generar el cuestionario');
  }
  
  return JSON.parse(jsonMatch[0]);
}

export interface EvaluationRequest {
  bookTitle?: string;
  topic: string;
  topicDescription?: string;
  questionCount?: number;
  timeLimit?: number;
  language?: string;
  course?: string;
}

/**
 * Genera una evaluación con diferentes tipos de preguntas
 */
export async function generateEvaluation(request: EvaluationRequest): Promise<any> {
  const { bookTitle, topic, topicDescription, questionCount = 10, language = 'es', course } = request;

  const systemPrompt = language === 'es'
    ? `Eres un profesor experto en crear evaluaciones educativas.
       Responde SOLO con JSON válido.`
    : `You are an expert teacher in creating educational evaluations.
       Respond ONLY with valid JSON.`;

  const courseContext = course ? (language === 'es'
    ? `\nNivel: ${course}.`
    : `\nLevel: ${course}.`) : '';

  const prompt = language === 'es'
    ? `Crea una evaluación de ${questionCount} preguntas sobre "${topic}"${bookTitle ? ` de "${bookTitle}"` : ''}.${courseContext}

Incluye preguntas de:
- Verdadero/Falso (tipo: "TRUE_FALSE")
- Opción múltiple (tipo: "MULTIPLE_CHOICE")
- Selección múltiple (tipo: "MULTIPLE_SELECTION")

Responde SOLO con este JSON:
{
  "questions": [
    {
      "type": "TRUE_FALSE",
      "question": "Afirmación",
      "correctAnswer": true,
      "explanation": "Explicación"
    },
    {
      "type": "MULTIPLE_CHOICE",
      "question": "¿Pregunta?",
      "options": ["A", "B", "C", "D"],
      "correctAnswerIndex": 0,
      "explanation": "Explicación"
    },
    {
      "type": "MULTIPLE_SELECTION",
      "question": "Selecciona todas las correctas:",
      "options": ["A", "B", "C", "D"],
      "correctAnswerIndices": [0, 2],
      "explanation": "Explicación"
    }
  ]
}`
    : `Create an evaluation with ${questionCount} questions about "${topic}"${bookTitle ? ` from "${bookTitle}"` : ''}.${courseContext}

Include questions of types:
- True/False (type: "TRUE_FALSE")
- Multiple choice (type: "MULTIPLE_CHOICE")  
- Multiple selection (type: "MULTIPLE_SELECTION")

Respond ONLY with this JSON:
{
  "questions": [
    {
      "type": "TRUE_FALSE",
      "question": "Statement",
      "correctAnswer": true,
      "explanation": "Explanation"
    },
    {
      "type": "MULTIPLE_CHOICE",
      "question": "Question?",
      "options": ["A", "B", "C", "D"],
      "correctAnswerIndex": 0,
      "explanation": "Explanation"
    }
  ]
}`;

  const content = await generateContent(prompt, { systemPrompt, temperature: 0.6 });
  
  const jsonMatch = content.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    throw new Error('No se pudo generar la evaluación');
  }
  
  return JSON.parse(jsonMatch[0]);
}
