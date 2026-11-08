'use client';
import { createContext, useContext, useState, type ReactNode } from 'react';

const AuthPreviewContext = createContext<{
  verificationEmail: string;
  setVerificationEmail: (email: string) => void;
} | null>(null);

/** Only a pending preview email crosses auth pages; credentials never leave their form. */
export function AuthPreviewProvider({ children }: { children: ReactNode }) {
  const [verificationEmail, setVerificationEmail] = useState('student@example.test');
  return (
    <AuthPreviewContext.Provider value={{ verificationEmail, setVerificationEmail }}>
      {children}
    </AuthPreviewContext.Provider>
  );
}

export function useAuthPreview() {
  return useContext(AuthPreviewContext);
}
