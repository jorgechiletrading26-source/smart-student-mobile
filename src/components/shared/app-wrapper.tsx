"use client";

import { useState, useEffect, ReactNode } from 'react';
import { AnimatePresence } from 'framer-motion';
import SplashScreen from '@/components/shared/splash-screen';

interface AppWrapperProps {
  children: ReactNode;
}

export default function AppWrapper({ children }: AppWrapperProps) {
  const [showSplash, setShowSplash] = useState(true);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    
    // Mostrar splash por 2.5 segundos
    const timer = setTimeout(() => {
      setShowSplash(false);
    }, 2500);

    return () => clearTimeout(timer);
  }, []);

  // Durante SSR, no mostrar nada del splash
  if (!mounted) {
    return <>{children}</>;
  }

  return (
    <>
      <AnimatePresence mode="wait">
        {showSplash && <SplashScreen isVisible={showSplash} />}
      </AnimatePresence>
      <div style={{ opacity: showSplash ? 0 : 1, transition: 'opacity 0.3s ease-in-out' }}>
        {children}
      </div>
    </>
  );
}
