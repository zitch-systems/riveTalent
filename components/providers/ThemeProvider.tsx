'use client';
// components/providers/ThemeProvider.tsx
import type { ComponentProps } from 'react';
import { ThemeProvider as NextThemesProvider } from 'next-themes';
import { ThemeColor } from './ThemeColor';

export function ThemeProvider({ children, ...props }: ComponentProps<typeof NextThemesProvider>) {
  return (
    <NextThemesProvider {...props}>
      <ThemeColor />
      {children}
    </NextThemesProvider>
  );
}
