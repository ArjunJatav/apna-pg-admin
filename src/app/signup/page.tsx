import type { Metadata } from 'next';
import React from 'react';
import { SignupForm } from '@/components/auth/SignupForm';

export const metadata: Metadata = {
  title: 'Create Account — Apna PG Super Admin',
  description: 'Create a Super Admin account for Apna PG',
};

export default function SignupPage(): React.JSX.Element {
  return <SignupForm />;
}
