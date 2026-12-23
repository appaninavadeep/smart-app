import React, { useMemo } from 'react';
import { SoapBubbleMaterial } from '@/components/soap-bubble';
import { useAppStore } from '@/stores/useAppStore';

export const LIGHT_GLASS_SETTINGS = {
  glass: 0.95,
  iridescence: 0.5,
  filmScale: 4.85,
  oilOpacity: 1,
  oilCoverage: 0.73,
  oilEdge: 18,
  oilEdgeFade: 2.33,
  clearCenter: 0.57,
  thickness: 480,
  drainage: 0.35,
  swirl: 0.5,
  reflectivity: 1.3,
  refraction: 0.15,
  dispersion: 1,
  bevel: 14,
} as const;

export const RAINBOW_GLASS_SETTINGS = {
  glass: 0.95,
  iridescence: 2,
  filmScale: 4.85,
  oilOpacity: 1,
  oilCoverage: 1,
  oilEdge: 18,
  oilEdgeFade: 1,
  clearCenter: 0.73,
  thickness: 480,
  drainage: 0.35,
  swirl: 0.5,
  reflectivity: 1.3,
  refraction: 0.15,
  dispersion: 1,
  bevel: 14,
} as const;

/**
 * Single shared SoapBubbleMaterial provider for the entire app.
 * Uses the exact Light glass preset in light mode and Rainbow glass preset in dark mode.
 */
export const BubbleThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const theme = useAppStore((s) => s.theme);

  const isLight = useMemo(() => {
    if (theme === 'light') return true;
    if (theme === 'dark') return false;
    return (
      typeof window !== 'undefined' &&
      !window.matchMedia('(prefers-color-scheme: dark)').matches
    );
  }, [theme]);

  const settings = isLight ? LIGHT_GLASS_SETTINGS : RAINBOW_GLASS_SETTINGS;

  return (
    <SoapBubbleMaterial {...settings} environment="auto">
      {children}
    </SoapBubbleMaterial>
  );
};
