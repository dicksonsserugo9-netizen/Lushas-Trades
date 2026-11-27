"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ReactNode, useEffect, useState } from "react";
import { useQuotes, useWorkspace } from "@/components/providers";
import { Icon, StatusPill } from "@/components/ui";

export function Logo({ size = 28, tagline = false }: { size?: number; tagline?: boolean }) {
  // Placeholder logo — replace /public/icons/logo.svg and this component with final brand artwork.
  return (
    <span className="flex items-center gap-2">
      <svg width={size} height={size} viewBox="0 0 512 512" aria-hidden="true">
        <defs>
          <linearGradient id="lg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#4aa3ff" />
            <stop offset="1" stopColor="#1f6feb" />
          </linearGradient>
        </defs>
        <rect width="512" height="512" rx="112" fill="#0b0e13" stroke="#1f2733" strokeWidth="14" />
        <path d="M150 112v236a24 24 0 0 0 24 24h196" fill="none" stroke="url(#lg)" strokeWidth="44" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M214 300l62-78 44 44 56-86" fill="none" stroke="#26a69a" strokeWidth="30" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="376" cy="180" r="20" fill="#26a69a" />
      </svg>
      <span className="leading-none">
        <span className="block text-[13px] font-extrabold tracking-[0.14em]">LUSHAS TRADES</span>
        {tagline && <span className="mt-0.5 block text-[9px] font-medium tracking-wide text-muted">Advanced Multi-Broker Trading Terminal</span>}
      </span>
    </span>
  );
}

const NAV = [
  { href: "/", label: "Terminal", icon: '<path d="M3 17l5-6 4 3 8-9"/><path d="M3 21h18"/>' },
  { href: "/dashboard", label: "Account", icon: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M8 15h4"/>' },
  { href: "/connect", label: "Connect", icon: '<path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1M14 10a4 4 0 00-5.7 0l-3 3A4 4 0 0011 18.7l1-1"/>' },
  { href: "/risk", label: "Risk", icon: '<path d="M12 3l9 16H3z"/><path d="M12 10v4M12 17v.5"/>' },
  { href: "/settings", label: "More", icon: '<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>' },
];

export const MORE_PATHS = ["/settings", "/install", "/status"];

export default function AppShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const { ws, update } = useWorkspace();
  const { feed, online } = useQuotes();
  const [clock, setClock] = useState("");

  useEffect(() => {
    const f = () => setClock(new Date().toISOString().slice(11, 19) + " UTC");
    f();
    const id = setInterval(f, 1000);
    return () => clearInterval(id);
  }, []);

  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href)) || (href === "/settings" && MORE_PATHS.slice(1).some((p) => path.startsWith(p)));

  return (
    <div className="flex h-dvh flex-col bg-bg">
      <header className="flex h-11 shrink-0 items-center gap-3 border-b border-line bg-panel px-3">
        <Link href="/" aria-label="LUSHAS TRADES home" className="shrink-0">
          <Logo tagline />
        </Link>
        <nav className="ml-4 hidden items-center gap-1 md:flex" aria-label="Primary">
          {NAV.slice(0, 5).map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className={`flex h-8 items-center gap-1.5 rounded px-3 text-xs font-semibold transition-colors ${active(n.href) ? "bg-accent/15 text-accent" : "text-muted hover:bg-panel2 hover:text-fg"}`}
            >
              <Icon d={n.icon} size={14} />
              {n.label}
            </Link>
          ))}
          <Link href="/settings" className={`flex h-8 items-center rounded px-3 text-xs font-semibold ${path.startsWith("/settings") ? "bg-accent/15 text-accent" : "text-muted hover:bg-panel2 hover:text-fg"}`}>
            Settings
          </Link>
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <span className="hidden lg:inline">
            {!online ? (
              <StatusPill kind="off">OFFLINE</StatusPill>
            ) : feed.liveOk ? (
              <StatusPill kind="live">● CRYPTO FEED LIVE</StatusPill>
            ) : (
              <StatusPill kind="demo">FEED: DEMO</StatusPill>
            )}
          </span>
          <Link href="/connect" title="No broker connected. Trading is disabled.">
            <StatusPill kind="demo">DEMO MODE · NO BROKER</StatusPill>
          </Link>
          <span className="num hidden text-[11px] text-muted xl:inline">{clock}</span>
          <button
            aria-label="Toggle light / dark theme"
            title="Toggle theme"
            onClick={() => update((w) => ({ ...w, theme: w.theme === "dark" ? "light" : "dark" }))}
            className="flex h-8 w-8 items-center justify-center rounded text-muted hover:bg-panel2 hover:text-fg"
          >
            {ws.theme === "dark" ? <Icon d='<path d="M21 12.8A9 9 0 1111.2 3a7 7 0 009.8 9.8z"/>' /> : <Icon d='<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M19 5l-1.5 1.5M6.5 17.5L5 19"/>' />}
          </button>
        </div>
      </header>

      {!online && (
        <div role="alert" className="shrink-0 bg-down/15 px-3 py-1 text-center text-[11px] font-semibold text-down">
          You are OFFLINE — showing the cached application shell only. Live prices and all trading actions are disabled.
        </div>
      )}

      <main key={path} className="page-in min-h-0 flex-1 overflow-auto">
        {children}
      </main>

      <nav className="safe-bottom flex shrink-0 border-t border-line bg-panel md:hidden" aria-label="Mobile primary">
        {NAV.map((n) => (
          <Link
            key={n.href}
            href={n.href}
            className={`flex flex-1 flex-col items-center gap-0.5 py-1.5 text-[10px] font-semibold ${active(n.href) ? "text-accent" : "text-muted"}`}
          >
            <Icon d={n.icon} size={19} />
            {n.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
