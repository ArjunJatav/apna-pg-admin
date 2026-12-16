import type { Metadata } from 'next';
import React from 'react';
import { LoginForm } from '@/components/auth/LoginForm';

export const metadata: Metadata = {
  title: 'Sign In — Apna PG Super Admin',
  description: 'Sign in to the Apna PG Super Admin Console',
};

export default function LoginPage(): React.JSX.Element {
  return <LoginForm />;
}
