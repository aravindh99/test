"use client";

import { createContext, useContext, useState, useEffect, ReactNode } from "react";

interface CookieConsentContextType {
  hasConsented: boolean | null;
  consentGiven: boolean;
  acceptCookies: () => void;
  declineCookies: () => void;
}

const CookieConsentContext = createContext<CookieConsentContextType | undefined>(undefined);

interface CookieConsentProviderProps {
  children: ReactNode;
}

export function CookieConsentProvider({ children }: CookieConsentProviderProps) {
  const [hasConsented, setHasConsented] = useState<boolean | null>(null);
  const [consentGiven, setConsentGiven] = useState(false);

  useEffect(() => {
    // Check if user has already made a choice
    const consent = localStorage.getItem('cookieConsent');
    if (consent === 'accepted') {
      setHasConsented(true);
      setConsentGiven(true);
    } else if (consent === 'declined') {
      setHasConsented(false);
      setConsentGiven(true);
    } else {
      setHasConsented(null);
      setConsentGiven(false);
    }
  }, []);

  const acceptCookies = () => {
    localStorage.setItem('cookieConsent', 'accepted');
    setHasConsented(true);
    setConsentGiven(true);
  };

  const declineCookies = () => {
    localStorage.setItem('cookieConsent', 'declined');
    setHasConsented(false);
    setConsentGiven(true);
    
    // Clear existing data if user declines
    try {
      localStorage.clear();
      sessionStorage.clear();
    } catch (error) {
      console.warn('Could not clear storage:', error);
    }
  };

  return (
    <CookieConsentContext.Provider value={{
      hasConsented,
      consentGiven,
      acceptCookies,
      declineCookies
    }}>
      {children}
    </CookieConsentContext.Provider>
  );
}

export function useCookieConsent() {
  const context = useContext(CookieConsentContext);
  if (context === undefined) {
    throw new Error('useCookieConsent must be used within a CookieConsentProvider');
  }
  return context;
}
