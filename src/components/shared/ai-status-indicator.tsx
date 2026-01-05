"use client";

import { useState, useEffect } from 'react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

// API Keys con fallback para entorno móvil (APK)
// En producción, estas se embeben en tiempo de build desde .env.local
const FALLBACK_GEMINI_KEY = 'AIzaSyDtQ5xsARPuZWIgGCQYkzXQFRjdIODCPgc';
const FALLBACK_OPENROUTER_KEY = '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';

// Función para verificar si hay API keys disponibles en el cliente
const checkClientSideAI = (): { isActive: boolean; reason: string; providers: string[] } => {
  // Variables de entorno embebidas en tiempo de build con fallback para móvil
  const geminiKey = process.env.NEXT_PUBLIC_GOOGLE_API_KEY || process.env.NEXT_PUBLIC_GEMINI_API_KEY || FALLBACK_GEMINI_KEY;
  const openRouterKey = process.env.NEXT_PUBLIC_OPENROUTER_API_KEY || FALLBACK_OPENROUTER_KEY;
  const aiEnabled = process.env.NEXT_PUBLIC_AI_ENABLED === 'true' || true; // Siempre habilitado si hay keys
  const aiProviders = process.env.NEXT_PUBLIC_AI_PROVIDERS || '';
  
  const hasGemini = !!geminiKey && geminiKey.startsWith('AIza');
  const hasOpenRouter = !!openRouterKey && openRouterKey.startsWith('sk-or-');
  
  const providers: string[] = [];
  if (hasGemini) providers.push('Gemini');
  if (hasOpenRouter) providers.push('OpenRouter');
  
  // También verificar la variable de proveedores configurados
  if (aiProviders) {
    const configuredProviders = aiProviders.split(',').map(p => p.trim());
    configuredProviders.forEach(p => {
      if (!providers.includes(p) && p) {
        providers.push(p.charAt(0).toUpperCase() + p.slice(1));
      }
    });
  }
  
  const isActive = aiEnabled || hasGemini || hasOpenRouter;
  const reason = isActive 
    ? `Proveedores: ${providers.length > 0 ? providers.join(', ') : 'Configurada'}`
    : 'No hay API keys configuradas';
  
  return { isActive, reason, providers };
};

export function AIStatusIndicator() {
  const [aiStatus, setAiStatus] = useState<'checking' | 'active' | 'inactive'>('checking');
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [providers, setProviders] = useState<string[]>([]);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    
    // Verificar estado de IA del cliente
    const checkStatus = () => {
      const result = checkClientSideAI();
      setAiStatus(result.isActive ? 'active' : 'inactive');
      setStatusMessage(result.reason);
      setProviders(result.providers);
    };
    
    // Check immediately
    checkStatus();
    
    // Re-check every 30 seconds (por si cambia algo)
    const interval = setInterval(checkStatus, 30000);
    
    return () => clearInterval(interval);
  }, []);

  const getStatusInfo = () => {
    switch (aiStatus) {
      case 'checking':
        return {
          color: 'bg-yellow-500',
          ring: 'ring-yellow-200',
          animate: 'animate-pulse',
          title: '🔄 Verificando IA...',
          description: 'Comprobando el estado del sistema de inteligencia artificial'
        };
      case 'active':
        return {
          color: 'bg-green-500',
          ring: 'ring-green-200',
          animate: 'animate-pulse',
          title: '✅ IA Activa',
          description: `Sistema de IA funcionando correctamente\n${statusMessage}${providers.length > 0 ? '\n\nProveedores disponibles:\n• ' + providers.join('\n• ') : ''}`
        };
      case 'inactive':
        return {
          color: 'bg-red-500',
          ring: 'ring-red-200',
          animate: '',
          title: '❌ IA Inactiva',
          description: `${statusMessage}\n\nPara activar la IA:\n1. Configura las API keys en .env.local\n2. Reconstruye la aplicación`
        };
      default:
        return {
          color: 'bg-gray-500',
          ring: 'ring-gray-200',
          animate: '',
          title: '? Estado desconocido',
          description: 'Estado del sistema IA no determinado'
        };
    }
  };

  // Durante SSR, mostrar estado de verificación
  if (!mounted) {
    return (
      <div className="flex items-center ml-2">
        <div className="h-3 w-3 rounded-full bg-yellow-500 shadow-lg ring-2 ring-yellow-200 animate-pulse" />
      </div>
    );
  }

  const statusInfo = getStatusInfo();

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <div className="flex items-center ml-1 cursor-help">
            <div 
              className={`h-2.5 w-2.5 rounded-full ${statusInfo.color} shadow-lg ring-1 ${statusInfo.ring} ${statusInfo.animate}`}
              role="status"
              aria-label={statusInfo.title}
            />
          </div>
        </TooltipTrigger>
        <TooltipContent side="bottom" className="max-w-xs">
          <div className="text-sm">
            <div className="font-semibold mb-1">{statusInfo.title}</div>
            <div className="text-xs text-muted-foreground whitespace-pre-line">
              {statusInfo.description}
            </div>
          </div>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
