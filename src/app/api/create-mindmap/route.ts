import { NextRequest, NextResponse } from 'next/server';
import { generateContent, useOpenRouter } from '@/lib/ai-client';

export const runtime = 'nodejs';
export const maxDuration = 60;

interface MindMapNode {
  id: string;
  label: string;
  children?: MindMapNode[];
}

interface MindMapRequest {
  topic: string;
  subject?: string;
  course?: string;
  language?: string;
  depth?: number;
}

export async function POST(request: NextRequest) {
  try {
    const body: MindMapRequest = await request.json();
    const { topic, subject, course, language = 'es', depth = 3 } = body;

    if (!topic) {
      return NextResponse.json(
        { error: 'Topic is required' },
        { status: 400 }
      );
    }

    console.log(`[create-mindmap] Request received:`, { topic, subject, course, language, depth });
    console.log(`[create-mindmap] Using provider: ${useOpenRouter ? 'OpenRouter' : 'Google AI'}`);

    const systemPrompt = language === 'es'
      ? `Eres un experto en crear mapas mentales educativos estructurados.
         Debes generar una estructura jerárquica clara y organizada.
         Responde SIEMPRE en formato JSON válido.`
      : `You are an expert in creating structured educational mind maps.
         You must generate a clear and organized hierarchical structure.
         ALWAYS respond in valid JSON format.`;

    const courseContext = course ? (language === 'es'
      ? `\nNivel educativo: ${course}.`
      : `\nEducational level: ${course}.`) : '';

    const subjectContext = subject ? (language === 'es'
      ? `\nAsignatura: ${subject}.`
      : `\nSubject: ${subject}.`) : '';

    const prompt = language === 'es'
      ? `Genera un mapa mental educativo sobre el tema "${topic}".${subjectContext}${courseContext}

El mapa mental debe tener ${depth} niveles de profundidad.

Responde ÚNICAMENTE con un JSON válido con esta estructura exacta:
{
  "title": "Título del tema central",
  "nodes": [
    {
      "id": "1",
      "label": "Concepto principal 1",
      "children": [
        {
          "id": "1.1",
          "label": "Subconcepto 1.1",
          "children": [
            { "id": "1.1.1", "label": "Detalle 1.1.1" }
          ]
        }
      ]
    }
  ]
}

Genera entre 4-6 nodos principales, cada uno con 2-4 subnodos, y estos con 2-3 detalles.
El contenido debe ser educativo, preciso y relevante para estudiantes.`
      : `Generate an educational mind map about the topic "${topic}".${subjectContext}${courseContext}

The mind map should have ${depth} levels of depth.

Respond ONLY with a valid JSON with this exact structure:
{
  "title": "Central topic title",
  "nodes": [
    {
      "id": "1",
      "label": "Main concept 1",
      "children": [
        {
          "id": "1.1",
          "label": "Subconcept 1.1",
          "children": [
            { "id": "1.1.1", "label": "Detail 1.1.1" }
          ]
        }
      ]
    }
  ]
}

Generate 4-6 main nodes, each with 2-4 subnodes, and these with 2-3 details.
The content should be educational, accurate, and relevant for students.`;

    const response = await generateContent(prompt, {
      systemPrompt,
      temperature: 0.7,
      maxTokens: 4096,
      jsonMode: true,
    });

    // Limpiar y parsear el JSON
    let cleanJson = response.trim();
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

    let mindMapData;
    try {
      mindMapData = JSON.parse(cleanJson);
    } catch (parseError) {
      console.error('[create-mindmap] JSON parse error:', parseError);
      // Intentar extraer JSON de la respuesta
      const jsonMatch = cleanJson.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        mindMapData = JSON.parse(jsonMatch[0]);
      } else {
        throw new Error('Invalid JSON response from AI');
      }
    }

    console.log(`[create-mindmap] Mind map generated successfully. Nodes: ${mindMapData.nodes?.length || 0}`);

    return NextResponse.json({
      ...mindMapData,
      success: true,
    });

  } catch (error) {
    console.error('[create-mindmap] Error:', error);
    return NextResponse.json(
      { 
        error: error instanceof Error ? error.message : 'Failed to create mind map',
        success: false 
      },
      { status: 500 }
    );
  }
}
