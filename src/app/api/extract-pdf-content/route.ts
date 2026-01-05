import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const maxDuration = 30;

interface PDFExtractionRequest {
  pdfUrl?: string;
  pdfBase64?: string;
}

export async function POST(request: NextRequest) {
  try {
    const body: PDFExtractionRequest = await request.json();
    const { pdfUrl, pdfBase64 } = body;

    if (!pdfUrl && !pdfBase64) {
      return NextResponse.json(
        { error: 'PDF URL or base64 content is required' },
        { status: 400 }
      );
    }

    console.log(`[extract-pdf-content] Request received. URL: ${pdfUrl ? 'Yes' : 'No'}, Base64: ${pdfBase64 ? 'Yes' : 'No'}`);

    let pdfContent = '';

    if (pdfBase64) {
      // Para contenido base64, intentamos extraer texto básico
      // En una implementación completa, usaríamos una librería como pdf-parse
      try {
        const buffer = Buffer.from(pdfBase64, 'base64');
        // Intentar extraer texto simple del buffer
        pdfContent = extractTextFromBuffer(buffer);
      } catch (error) {
        console.error('[extract-pdf-content] Error processing base64:', error);
        pdfContent = 'Unable to extract text from PDF. Please provide a topic manually.';
      }
    } else if (pdfUrl) {
      try {
        // Descargar el PDF
        const response = await fetch(pdfUrl);
        if (!response.ok) {
          throw new Error(`Failed to fetch PDF: ${response.status}`);
        }
        const buffer = Buffer.from(await response.arrayBuffer());
        pdfContent = extractTextFromBuffer(buffer);
      } catch (error) {
        console.error('[extract-pdf-content] Error fetching PDF:', error);
        pdfContent = 'Unable to fetch or extract text from PDF URL.';
      }
    }

    console.log(`[extract-pdf-content] Extracted ${pdfContent.length} characters`);

    return NextResponse.json({
      content: pdfContent,
      success: true,
      length: pdfContent.length,
    });

  } catch (error) {
    console.error('[extract-pdf-content] Error:', error);
    return NextResponse.json(
      { 
        error: error instanceof Error ? error.message : 'Failed to extract PDF content',
        success: false 
      },
      { status: 500 }
    );
  }
}

// Función simple para extraer texto de un buffer PDF
// Esta es una implementación básica - para producción usar pdf-parse o similar
function extractTextFromBuffer(buffer: Buffer): string {
  const content = buffer.toString('utf-8');
  
  // Intentar extraer texto visible del PDF
  const textMatches = content.match(/\((.*?)\)/g);
  if (textMatches && textMatches.length > 0) {
    const extractedText = textMatches
      .map(match => match.slice(1, -1))
      .filter(text => text.length > 2 && /[a-zA-ZáéíóúñÁÉÍÓÚÑ]/.test(text))
      .join(' ');
    
    if (extractedText.length > 50) {
      return extractedText.substring(0, 10000);
    }
  }

  // Buscar streams de texto
  const streamMatches = content.match(/stream[\s\S]*?endstream/g);
  if (streamMatches) {
    let streamText = '';
    for (const stream of streamMatches) {
      const cleanStream = stream
        .replace(/stream|endstream/g, '')
        .replace(/[^\x20-\x7E\xC0-\xFF]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      if (cleanStream.length > 10) {
        streamText += cleanStream + ' ';
      }
    }
    if (streamText.length > 50) {
      return streamText.substring(0, 10000);
    }
  }

  return 'Could not extract readable text from PDF. The file may be scanned or image-based. Please enter the topic manually.';
}
