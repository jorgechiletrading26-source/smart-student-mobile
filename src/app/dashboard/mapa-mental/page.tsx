
"use client";

import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import Image from 'next/image'; 
import Link from 'next/link';
import { useLanguage } from '@/contexts/language-context';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Network, Sparkles, Download, Newspaper as SummaryIcon, FileQuestion, ClipboardList, BookOpen, Loader2, RefreshCw } from 'lucide-react'; 
import { BookCourseSelector } from '@/components/common/book-course-selector';
import { generateMindMap as generateMindMapClient } from '@/lib/ai-service-client';
import { useToast } from "@/hooks/use-toast";
import { useAIProgress } from "@/hooks/use-ai-progress";
import { cn } from '@/lib/utils';
import { contentDB } from '@/lib/sql-content';
import { useAuth } from '@/contexts/auth-context';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { analyzeSubjectTopics } from '@/ai/flows/analyze-subject-topics';
import { TopicDescription } from '@/lib/topic-descriptions';

// Helper para generar SVG del mapa mental
function generateMindMapSVG(data: any, language: string): string {
  const title = data?.title || 'Mapa Mental';
  const nodes = data?.nodes || [];
  
  const colors = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'];
  const width = 800;
  const height = 600;
  const centerX = width / 2;
  const centerY = height / 2;
  
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">`;
  svg += `<rect width="100%" height="100%" fill="#1a1a2e"/>`;
  
  // Título central
  svg += `<ellipse cx="${centerX}" cy="${centerY}" rx="120" ry="50" fill="#6366f1" stroke="#818cf8" stroke-width="3"/>`;
  svg += `<text x="${centerX}" y="${centerY}" text-anchor="middle" dominant-baseline="middle" fill="white" font-size="14" font-weight="bold">${escapeXml(title.substring(0, 30))}</text>`;
  
  // Nodos principales
  const angleStep = (2 * Math.PI) / Math.max(nodes.length, 1);
  const radius = 180;
  
  nodes.forEach((node: any, idx: number) => {
    const angle = angleStep * idx - Math.PI / 2;
    const x = centerX + radius * Math.cos(angle);
    const y = centerY + radius * Math.sin(angle);
    const color = colors[idx % colors.length];
    
    // Línea al centro
    svg += `<line x1="${centerX}" y1="${centerY}" x2="${x}" y2="${y}" stroke="${color}" stroke-width="2" opacity="0.7"/>`;
    
    // Nodo principal
    svg += `<ellipse cx="${x}" cy="${y}" rx="80" ry="30" fill="${color}" opacity="0.9"/>`;
    svg += `<text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="middle" fill="white" font-size="11">${escapeXml((node.label || '').substring(0, 25))}</text>`;
    
    // Subnodos
    const children = node.children || [];
    const childAngleStep = (Math.PI / 3) / Math.max(children.length - 1, 1);
    const childRadius = 100;
    const baseAngle = angle - Math.PI / 6;
    
    children.slice(0, 4).forEach((child: any, childIdx: number) => {
      const childAngle = baseAngle + childAngleStep * childIdx;
      const cx = x + childRadius * Math.cos(childAngle);
      const cy = y + childRadius * Math.sin(childAngle);
      
      svg += `<line x1="${x}" y1="${y}" x2="${cx}" y2="${cy}" stroke="${color}" stroke-width="1" opacity="0.5"/>`;
      svg += `<ellipse cx="${cx}" cy="${cy}" rx="55" ry="20" fill="${color}" opacity="0.6"/>`;
      svg += `<text x="${cx}" y="${cy}" text-anchor="middle" dominant-baseline="middle" fill="white" font-size="9">${escapeXml((child.label || '').substring(0, 20))}</text>`;
    });
  });
  
  svg += '</svg>';
  return svg;
}

function escapeXml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export default function MapaMentalPage() {
  const { translate, language: currentUiLanguage } = useLanguage();
  const { toast } = useToast();
  const { progress, progressText, isLoading, startProgress, stopProgress } = useAIProgress();
  const { user } = useAuth();
  const [selectedCourse, setSelectedCourse] = useState('');
  const [selectedSubject, setSelectedSubject] = useState('');
  const [selectedBook, setSelectedBook] = useState('');
  const [centralTheme, setCentralTheme] = useState('');
  const [isHorizontal, setIsHorizontal] = useState(false);
  const [mindMapResult, setMindMapResult] = useState<string | null>(null);
  const [currentCentralThemeForDisplay, setCurrentCentralThemeForDisplay] = useState('');
  
  // Estados para análisis automático de temas (igual que en resumen)
  const [subjectTopics, setSubjectTopics] = useState<string[]>([]);
  const [selectedSubjectTopic, setSelectedSubjectTopic] = useState<string>('');
  const [isAnalyzingSubject, setIsAnalyzingSubject] = useState(false);
  const [subjectBookTitle, setSubjectBookTitle] = useState<string>('');
  const [topicDescriptions, setTopicDescriptions] = useState<Record<string, TopicDescription>>({});
  
  // Ref para evitar llamadas duplicadas
  const hasAnalyzedRef = useRef<string>('');

  // Detectar el tipo de asignatura para mostrar icono apropiado
  const subjectIcon = useMemo(() => {
    const s = `${selectedBook || ''} ${selectedSubject || ''}`.toLowerCase();
    if (/matem|math|algebra|geometr/i.test(s)) return '🔢';
    if (/lenguaje|comunicacion|language|literatura/i.test(s)) return '📚';
    if (/ciencia|natural|science|biolog/i.test(s)) return '🔬';
    if (/historia|geography|social|civica/i.test(s)) return '🌍';
    return '📖';
  }, [selectedBook, selectedSubject]);

  // Limpiar el mapa cuando cambia el curso o la asignatura
  useEffect(() => {
    setMindMapResult(null);
    setCurrentCentralThemeForDisplay('');
    setCentralTheme('');
  }, [selectedCourse, selectedSubject]);

  // Analizar automáticamente los temas cuando se selecciona cualquier asignatura O cuando cambia el idioma
  useEffect(() => {
    // Incluir el idioma en la clave para forzar re-análisis cuando cambie
    const analyzeKey = `${selectedCourse}_${selectedSubject}_${currentUiLanguage}`;
    
    if (selectedCourse && selectedSubject && hasAnalyzedRef.current !== analyzeKey) {
      hasAnalyzedRef.current = analyzeKey;
      setIsAnalyzingSubject(true);
      setSubjectTopics([]);
      setSelectedSubjectTopic('');
      setSubjectBookTitle('');
      
      console.log('[MapaMental] Starting subject analysis for:', selectedCourse, selectedSubject, 'Language:', currentUiLanguage);
      
      analyzeSubjectTopics({
        courseName: selectedCourse,
        subjectName: selectedSubject,
        language: currentUiLanguage,
      }).then((res) => {
        console.log('[MapaMental] Subject analysis result:', res);
        if (res.topics && res.topics.length > 0) {
          setSubjectTopics(res.topics);
          setSubjectBookTitle(res.bookTitle || '');
          // Guardar las descripciones de temas si existen
          if (res.topicDescriptions) {
            setTopicDescriptions(res.topicDescriptions as unknown as Record<string, TopicDescription>);
          } else {
            setTopicDescriptions({});
          }
          toast({
            title: translate('quizPdfAnalyzeDone') || 'Análisis completado',
            description: `${translate('quizPdfTopicsFound') || 'Temas detectados'}: ${res.topics.length}`,
            variant: 'default',
          });
        }
      }).catch((e) => {
        console.error('[MapaMental] Error analizando asignatura:', e);
      }).finally(() => {
        setIsAnalyzingSubject(false);
      });
    } else if (!selectedSubject) {
      // Limpiar cuando no hay asignatura
      setSubjectTopics([]);
      setSelectedSubjectTopic('');
      setSubjectBookTitle('');
      setTopicDescriptions({});
    }
  }, [selectedCourse, selectedSubject, currentUiLanguage, toast, translate]);

  // Cuando se selecciona un tema de la asignatura, actualizar el campo de tema central
  const handleSubjectTopicSelect = useCallback((value: string) => {
    setSelectedSubjectTopic(value);
    if (value) setCentralTheme(value);
  }, []);

  // Función para resetear todos los filtros a su estado inicial
  const resetFilters = useCallback(() => {
    setSelectedCourse('');
    setSelectedBook('');
    setSelectedSubject('');
    setCentralTheme('');
    setSelectedSubjectTopic('');
    setSubjectTopics([]);
    setSubjectBookTitle('');
    setTopicDescriptions({});
    setIsHorizontal(false);
    hasAnalyzedRef.current = '';
    setMindMapResult(null);
  }, []);


  const handleGenerateMap = async () => {
     if (!selectedBook && !selectedSubject) {
      toast({ title: translate('errorGenerating'), description: translate('noBookSelected'), variant: 'destructive'});
      return;
    }
    if (!centralTheme.trim()) {
      toast({ title: translate('errorGenerating'), description: translate('noTopicProvided'), variant: 'destructive'});
      return;
    }

    setMindMapResult(null);
    setCurrentCentralThemeForDisplay(centralTheme.trim());
    
    // Start progress simulation
    const progressInterval = startProgress('mindmap', 10000);
    
    // Obtener la descripción del tema si existe
    const themeDesc = selectedSubjectTopic && topicDescriptions[selectedSubjectTopic] 
      ? topicDescriptions[selectedSubjectTopic].description 
      : undefined;
    
    try {
      console.log('[MapaMental] Usando servicio cliente directo');
      
      // Usar el servicio cliente directo (funciona en APK sin servidor)
      const mindMapData = await generateMindMapClient({
        bookTitle: selectedBook || selectedSubject,
        topic: centralTheme.trim(),
        topicDescription: themeDesc,
        language: currentUiLanguage,
        course: selectedCourse,
      });
      
      // Generar imagen SVG del mapa mental
      const svgImage = generateMindMapSVG(mindMapData, currentUiLanguage);
      const imageDataUri = `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(svgImage)))}`;
      
      setMindMapResult(imageDataUri);
      
      try {
        await contentDB.saveMindMap({
          id: crypto.randomUUID(),
          userId: (user as any)?.id || null,
          username: user?.username || null,
          courseId: selectedCourse || null,
          sectionId: null,
          subjectName: selectedBook || selectedSubject || null,
          centralTheme: centralTheme.trim(),
          imageDataUri: imageDataUri,
          language: currentUiLanguage,
          createdAt: new Date().toISOString()
        });
      } catch (e) { console.warn('[MapaMental] No se pudo persistir en BD', e); }
      
      // Show success notification
      toast({ 
        title: translate('mapGeneratedTitle'), 
        description: translate('mapGeneratedDesc'),
        variant: 'default'
      });
      
      // Increment maps count
      const currentCount = parseInt(localStorage.getItem('mapsCreatedCount') || '0', 10);
      localStorage.setItem('mapsCreatedCount', (currentCount + 1).toString());
      try { window.dispatchEvent(new Event('localStorageUpdate')); } catch {}
      try { window.dispatchEvent(new Event('toolCountersUpdated')); } catch {}
    } catch (error) {
      console.error("Error generating mind map:", error);
      toast({ title: translate('errorGenerating'), description: (error as Error).message, variant: 'destructive'});
      setMindMapResult(null);
    } finally {
      stopProgress(progressInterval);
    }
  };

  const handleDownloadPdf = () => {
    if (!mindMapResult) return;

    const title = `${translate('mindMapResultTitle').toUpperCase()} - ${currentCentralThemeForDisplay.toUpperCase()}`;
    
    const contentHtml = `
      <html>
        <head>
          <title>${title}</title>
          <style>
            @import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;700&display=swap');
            body { font-family: 'Space Grotesk', sans-serif; margin: 20px; text-align: center; }
            img { max-width: 100%; height: auto; border: 1px solid #eee; }
            h1 { font-size: 1.5em; margin-bottom: 1em; font-family: 'Space Grotesk', sans-serif; }
          </style>
        </head>
        <body>
          <h1>${title}</h1>
          <img src="${mindMapResult}" alt="${title}" />
        </body>
      </html>
    `;
    
    const printWindow = window.open('', '_blank');
    if (printWindow) {
      printWindow.document.write(contentHtml);
      printWindow.document.close();
      printWindow.focus();
      setTimeout(() => {
          printWindow.print();
      }, 500); 
    } else {
       toast({
        title: translate('errorGenerating'),
        description: translate('mapDownloadErrorPopupBlocked', {defaultValue: "Could not open print window. Please check your pop-up blocker settings."}),
        variant: 'destructive',
      });
    }
  };


  return (
    <div className="flex flex-col items-center text-center space-y-3">
      <Card className="w-full max-w-lg shadow-lg">
        <CardHeader className="items-center py-2 pb-1">
          <CardTitle className="text-base font-bold font-headline flex items-center gap-2">
            <Network className="w-4 h-4 text-yellow-500 dark:text-yellow-400" />
            {translate('mapPageTitle')}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 pt-1 pb-3">
          <BookCourseSelector
            selectedCourse={selectedCourse}
            selectedBook={selectedBook}
            selectedSubject={selectedSubject}
            onCourseChange={(course) => {
              // Cuando cambia el curso, resetear también la asignatura y tema
              setSelectedCourse(course);
              setSelectedSubject('');
              setSelectedBook('');
              setCentralTheme('');
              setSelectedSubjectTopic('');
              setSubjectTopics([]);
              setSubjectBookTitle('');
              hasAnalyzedRef.current = '';
              setMindMapResult(null);
            }}
            onBookChange={(book) => {
              setSelectedBook(book);
            }}
            onSubjectChange={(subject) => {
              // Cuando cambia la asignatura, resetear el tema
              setSelectedSubject(subject);
              setCentralTheme('');
              setSelectedSubjectTopic('');
              setMindMapResult(null);
            }}
            showSubjectSelector={true}
            showBookSelector={false}
            accentColor="yellow"
          />

          {/* Sección automática de temas de cualquier asignatura desde la biblioteca */}
          {selectedSubject && (
            <div className="space-y-1 p-2 border border-yellow-500/30 rounded bg-yellow-500/5">
              {isAnalyzingSubject ? (
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  Analizando...
                </div>
              ) : subjectTopics.length > 0 ? (
                <div className="space-y-1">
                  <Select value={selectedSubjectTopic} onValueChange={handleSubjectTopicSelect}>
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue placeholder="Selecciona tema..." />
                    </SelectTrigger>
                    <SelectContent className="select-accent-yellow">
                      {subjectTopics.map((t) => (
                        <SelectItem key={t} value={t} className="text-xs">
                          {t}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  
                  {selectedSubjectTopic && topicDescriptions[selectedSubjectTopic] && (
                    <p className="text-[10px] text-yellow-600 dark:text-yellow-400 leading-tight p-1 bg-yellow-50 dark:bg-yellow-900/20 rounded">
                      📖 {topicDescriptions[selectedSubjectTopic].description}
                    </p>
                  )}
                </div>
              ) : null}
            </div>
          )}
          
          <div className="flex items-center gap-2">
            <Textarea
              id="central-theme-input"
              rows={1}
              value={centralTheme}
              onChange={(e) => setCentralTheme(e.target.value)}
              placeholder="Tema central..."
              className="text-xs h-8 min-h-[32px] py-1 flex-1"
              disabled={!selectedCourse || !selectedSubject}
            />
            <div className="flex items-center gap-1">
              <Checkbox
                id="horizontal-orientation"
                checked={isHorizontal}
                onCheckedChange={(checked) => setIsHorizontal(Boolean(checked))}
                disabled={!selectedCourse || !selectedSubject}
                className="h-4 w-4"
              />
              <Label htmlFor="horizontal-orientation" className="text-[10px]">Horiz.</Label>
            </div>
          </div>
          <Button
            onClick={handleGenerateMap}
            disabled={isLoading || !selectedCourse || !selectedSubject || !centralTheme.trim()}
            className={cn(
              "w-1/2 mx-auto font-semibold py-1 text-[10px] home-card-button-yellow",
              "hover:brightness-110 hover:shadow-lg transition-all duration-200"
            )}
          >
            {isLoading ? (
              <>{translate('loading')} {progress}%</>
            ) : (
              <>
                <Sparkles className="w-5 h-5 mr-2" />
                {translate('mapGenerateBtn')}
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      {mindMapResult && !isLoading && (
        <Card className="w-full max-w-3xl text-left shadow-md">
           <CardHeader>
            <CardTitle className="font-headline text-center mind-map-title">
              {translate('mindMapResultTitle').toUpperCase()} - {currentCentralThemeForDisplay.toUpperCase()}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="mb-6">
              <img 
                src={mindMapResult} 
                alt={translate('mindMapResultTitle')} 
                className="w-full h-auto rounded-md border object-contain"
              />
            </div>
            
            {/* Botón para crear nuevo mapa mental */}
            <div className="mt-6 mb-4">
              <Button
                onClick={resetFilters}
                variant="outline"
                className="w-full font-semibold py-2 px-6 rounded-lg transition-colors border-yellow-500 text-yellow-600 hover:bg-yellow-500/10 text-xs sm:text-sm"
              >
                <RefreshCw className="mr-2 h-4 w-4" /> {translate('mapNewMap') || 'Generar Nuevo Mapa Mental'}
              </Button>
            </div>
            
            <div className="mt-8 pt-6 border-t border-border grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
              <Button
                onClick={handleDownloadPdf}
                className="font-semibold py-1.5 px-4 rounded-lg transition-colors home-card-button-yellow text-[10px] sm:text-xs"
              >
                <Download className="mr-2 h-4 w-4" /> {translate('mapActionDownloadPdf', {defaultValue: "Download PDF"})}
              </Button>
              <Button asChild className="font-semibold py-1.5 px-4 rounded-lg transition-colors home-card-button-blue text-[10px] sm:text-xs">
                <Link href="/dashboard/resumen">
                  <SummaryIcon className="mr-2 h-4 w-4" /> {translate('mapActionCreateSummary', {defaultValue: "Create Summary"})}
                </Link>
              </Button>
              <Button asChild className="font-semibold py-1.5 px-4 rounded-lg transition-colors home-card-button-cyan text-[10px] sm:text-xs">
                <Link href="/dashboard/cuestionario">
                  <FileQuestion className="mr-2 h-4 w-4" /> {translate('mapActionCreateQuiz', {defaultValue: "Create Quiz"})}
                </Link>
              </Button>
              <Button asChild className="font-semibold py-1.5 px-4 rounded-lg transition-colors home-card-button-purple text-[10px] sm:text-xs">
                <Link href="/dashboard/evaluacion">
                  <ClipboardList className="mr-2 h-4 w-4" /> {translate('mapActionCreateEval', {defaultValue: "Create Evaluation"})}
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
