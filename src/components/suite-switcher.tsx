"use client";

/**
 * Smart Suite top-level navigation between the five sibling apps.
 * Self-contained: no app-specific contexts so the file can be dropped
 * into every sibling repo verbatim.
 */

import { LineChart, Wallet, CalendarCheck2, Home, Ticket } from "lucide-react";

export type SuiteAppId = "invest" | "finance" | "planning" | "property" | "events";

const DEFAULT_URLS: Record<SuiteAppId, string> = {
  invest: "https://smart-invest-dun.vercel.app",
  finance: "https://smartfinance-pi.vercel.app",
  planning: "https://smart-planning-psi.vercel.app",
  property: "https://smartproperty-wheat.vercel.app",
  events: "https://smart-events-henna.vercel.app",
};

function urlFor(app: SuiteAppId): string {
  const env: Record<SuiteAppId, string | undefined> = {
    invest: process.env.NEXT_PUBLIC_URL_INVEST,
    finance: process.env.NEXT_PUBLIC_URL_FINANCE,
    planning: process.env.NEXT_PUBLIC_URL_PLANNING,
    property: process.env.NEXT_PUBLIC_URL_PROPERTY,
    events: process.env.NEXT_PUBLIC_URL_EVENTS,
  };
  return (env[app] && env[app]!.trim()) || DEFAULT_URLS[app];
}

const APPS: Array<{ id: SuiteAppId; label: string; Icon: typeof Wallet }> = [
  { id: "invest", label: "Invest", Icon: LineChart },
  { id: "finance", label: "Finance", Icon: Wallet },
  { id: "planning", label: "Planning", Icon: CalendarCheck2 },
  { id: "property", label: "Property", Icon: Home },
  { id: "events", label: "Events", Icon: Ticket },
];

interface Props {
  current: SuiteAppId;
  variant?: "compact" | "full";
}

export function SuiteSwitcher({ current, variant = "compact" }: Props) {
  if (variant === "full") {
    return (
      <div className="flex flex-col gap-1">
        <div className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
          Smart Suite
        </div>
        {APPS.map(({ id, label, Icon }) => {
          const isActive = id === current;
          const className =
            "flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors " +
            (isActive
              ? "bg-primary/15 text-primary cursor-default"
              : "text-muted-foreground hover:bg-accent hover:text-foreground");
          if (isActive) {
            return (
              <span key={id} className={className} aria-current="page">
                <Icon className="h-4 w-4" />
                {label}
              </span>
            );
          }
          return (
            <a key={id} href={urlFor(id)} className={className}>
              <Icon className="h-4 w-4" />
              {label}
            </a>
          );
        })}
      </div>
    );
  }

  return (
    <div
      className="inline-flex items-center gap-1 rounded-lg border bg-background/60 p-1"
      role="group"
      aria-label="Smart Suite"
    >
      {APPS.map(({ id, label, Icon }) => {
        const isActive = id === current;
        const className =
          "h-8 w-8 grid place-items-center rounded-md transition-colors " +
          (isActive
            ? "bg-primary text-primary-foreground cursor-default"
            : "text-muted-foreground hover:bg-accent hover:text-foreground");
        if (isActive) {
          return (
            <span
              key={id}
              className={className}
              aria-current="page"
              aria-label={label}
              title={label}
            >
              <Icon className="h-4 w-4" />
            </span>
          );
        }
        return (
          <a
            key={id}
            href={urlFor(id)}
            className={className}
            aria-label={label}
            title={label}
          >
            <Icon className="h-4 w-4" />
          </a>
        );
      })}
    </div>
  );
}
