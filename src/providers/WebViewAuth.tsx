"use client";

import { useCallback, useEffect } from "react";

declare global {
  interface Window {
    __IX__?: any;
  }
}

export const WebViewAuth = ({ children }: any) => {
  const handleWebViewInjection = useCallback(() => {
    try {
      if (typeof window !== 'undefined' && window.__IX__) {
        const injectedData = window.__IX__;

        if (injectedData.user && injectedData.tokens) {
          localStorage.setItem("user", JSON.stringify(injectedData.user));
          localStorage.setItem("accessToken", injectedData.tokens.accessToken);
          localStorage.setItem("idToken", injectedData.tokens.idToken);
          localStorage.setItem("refreshToken", injectedData.tokens.refreshToken);
          return true;
        }
      }
    } catch (error) {
      console.error("Error handling WebView injection:", error);
    }
    return false
  }, []);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      handleWebViewInjection();
    }
  }, [handleWebViewInjection]);

  return <>{children}</>;
};
