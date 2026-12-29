'use client';

import React, { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { AmbientBackdrop } from '@/components/layout/AmbientBackdrop';
import { GlassCard } from '@/components/ui/GlassCard';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/hooks/useTheme';

interface AuthShellProps {
  title: string;
  subtitle: string;
  footer: React.ReactNode;
  children: React.ReactNode;
}

/** The frame around the sign-in pages. Someone already signed in goes to the console. */
export function AuthShell({
  title,
  subtitle,
  footer,
  children,
}: AuthShellProps): React.JSX.Element {
  const router = useRouter();
  const { user } = useAuth();
  const { themeMode, toggleTheme } = useTheme();

  useEffect(() => {
    if (user) router.replace('/');
  }, [user, router]);

  return (
    <AmbientBackdrop>
      <div className="auth-layout">
        <header className="auth-topbar">
          <div>
            <div className="brand-title">Apna PG</div>
            <div className="brand-subtitle">Owners and admins</div>
          </div>
          <ThemeToggle themeMode={themeMode} onToggle={toggleTheme} />
        </header>
        <main className="auth-center">
          <GlassCard className="auth-card">
            <div className="auth-header">
              <h1 className="auth-title">{title}</h1>
              <p className="auth-subtitle">{subtitle}</p>
            </div>
            {children}
            <div className="auth-footer">{footer}</div>
          </GlassCard>
        </main>
      </div>
    </AmbientBackdrop>
  );
}
