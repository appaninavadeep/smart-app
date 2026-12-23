import React from 'react';

/**
 * Soap Bubble WebGL effects have been disabled in favor of the unified
 * flat navy UI matching the sidebar theme (#0f1b31 / #b3b8d4 / #ffffff).
 * Preserves component contract so all wrapped views keep working unchanged.
 */
export const BubbleThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  return <>{children}</>;
};
