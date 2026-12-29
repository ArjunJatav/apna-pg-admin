import type { Metadata } from 'next';
import React from 'react';
import { SignupForm } from '@/components/auth/SignupForm';

export const metadata: Metadata = { title: 'Create account' };

export default function SignupPage(): React.JSX.Element {
  return <SignupForm />;
}
