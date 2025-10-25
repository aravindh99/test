import type { Metadata } from "next";
import { Montserrat } from "next/font/google";
import "./globals.css";
import { Suspense } from "react";
import QueryProvider from "./components/QueryProvider";
import { WebViewAuth } from "@/providers/WebViewAuth";
import { CookieConsentProvider } from "@/providers/CookieConsentProvider";
import SiteHeader from "@/components/ui/SiteHeader";
import ClientShell from "./ClientShell";
import { ToastProvider } from "@/components/ui/Toast";

const montserrat = Montserrat({
  variable: "--font-montserrat",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700", "800", "900"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "IntuitionX - Become Brilliant",
  description: "Sign in to IntuitionX and become brilliant",
  icons: {
    icon: '/x.svg',
    shortcut: '/x.svg',
    apple: '/x.svg',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link rel="icon" href="/favicon.ico" sizes="any" />
      </head>
      <body
        className={`${montserrat.variable} font-montserrat antialiased overflow-x-hidden`}
      >
        <QueryProvider>
          <CookieConsentProvider>
            <WebViewAuth>
              <ToastProvider>
                <Suspense>
                  <ClientShell>
                    {children}
                  </ClientShell>
                </Suspense>
              </ToastProvider>
            </WebViewAuth>
          </CookieConsentProvider>
        </QueryProvider>
      </body>
    </html>
  );
}