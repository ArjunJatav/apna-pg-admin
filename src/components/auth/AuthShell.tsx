'use client';

import React, { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { ShieldCheck } from 'lucide-react';
import { AmbientBackdrop } from '@/components/layout/AmbientBackdrop';
import { GlassCard } from '@/components/ui/GlassCard';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/hooks/useTheme';
import { isSupabaseAuthEnabled } from '@/services/authService';

interface AuthShellProps {
  title: string;
  subtitle: string;
  footer: React.ReactNode;
  children: React.ReactNode;
}

/** Shared liquid-glass shell for login and signup pages with authenticated redirect. */
export function AuthShell({
  title,
  subtitle,
  footer,
  children,
}: AuthShellProps): React.JSX.Element {
  const router = useRouter();
  const { isAuthenticated, isChecking } = useAuth();
  const { themeMode, toggleTheme } = useTheme();
  const modeLabel = isSupabaseAuthEnabled() ? 'Supabase Auth' : 'Local Preview Auth';

  useEffect(() => {
    if (!isChecking && isAuthenticated) {
      router.replace('/');
    }
  }, [isChecking, isAuthenticated, router]);

  return (
    <AmbientBackdrop>
      <div className="auth-layout">
        <header className="auth-topbar">
          <div>
            <div className="brand-title">Apna PG</div>
            <div className="brand-subtitle">Super Admin Console</div>
          </div>
          <ThemeToggle themeMode={themeMode} onToggle={toggleTheme} />
        </header>

        <main className="auth-center">
          <GlassCard className="auth-card">
            <div className="auth-header">
              <span className="auth-badge">
                <ShieldCheck size={13} />
                <span>{modeLabel}</span>
              </span>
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
