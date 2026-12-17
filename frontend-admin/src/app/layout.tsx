import type { Metadata } from 'next';
import { Manrope } from 'next/font/google';
import React from 'react';
import { AuthProvider } from '@/context/AuthContext';
import '../styles/liquidGlass.css';

const manrope = Manrope({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Apna PG — Super Admin',
  description: 'Monochrome Liquid Glass Super Admin Console for Apna PG',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>): React.JSX.Element {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={manrope.className}>
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
