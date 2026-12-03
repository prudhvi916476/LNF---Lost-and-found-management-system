'use client';

import React, { createContext, useContext } from 'react';
import { GoogleOAuthProvider } from '@react-oauth/google';
import { GoogleOneTap } from '../google-one-tap';

const GoogleAuthEnabledContext = createContext(false);

export function useGoogleAuthEnabled(): boolean {
  return useContext(GoogleAuthEnabledContext);
}

interface GoogleAuthProviderProps {
  children: React.ReactNode;
  clientId: string;
}

export function GoogleAuthProvider({ children, clientId }: GoogleAuthProviderProps) {
  const normalizedId = clientId?.trim() || '';
  const hasValidClientId =
    !!normalizedId &&
    normalizedId !== 'your-google-client-id' &&
    !normalizedId.startsWith('your-');

  if (!hasValidClientId) {
    return (
      <GoogleAuthEnabledContext.Provider value={false}>
        {children}
      </GoogleAuthEnabledContext.Provider>
    );
  }

  return (
    <GoogleAuthEnabledContext.Provider value={true}>
      <GoogleOAuthProvider clientId={normalizedId}>
        {children}
        <GoogleOneTap />
      </GoogleOAuthProvider>
    </GoogleAuthEnabledContext.Provider>
  );
}
