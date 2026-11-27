import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { Providers } from "@/components/providers";
import AppShell from "@/components/AppShell";

export const metadata: Metadata = {
  title: { default: "LUSHAS TRADES — Advanced Multi-Broker Trading Terminal", template: "%s · LUSHAS TRADES" },
  description: "Advanced Multi-Broker Trading Terminal. MT5-style web trading workspace with charts, indicators, drawing tools and Smart Money Concepts.",
  applicationName: "Lushas Trades",
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/favicon.png", sizes: "48x48", type: "image/png" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: "/icons/apple-touch-icon.png",
  },
  appleWebApp: { capable: true, title: "Lushas", statusBarStyle: "black-translucent" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0b0e13",
};

const themeScript = `try{var w=JSON.parse(localStorage.getItem('lushas.workspace.v1')||'{}');document.documentElement.dataset.theme=w.theme==='light'?'light':'dark'}catch(e){document.documentElement.dataset.theme='dark'}`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="antialiased">
        <Providers>
          <AppShell>{children}</AppShell>
        </Providers>
      </body>
    </html>
  );
}
