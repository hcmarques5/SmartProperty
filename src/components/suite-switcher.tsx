"use client";

/**
 * Smart Suite: switch between the five sibling apps from the current app's
 * icon. Tapping the icon opens the list; tapping the current app, the icon
 * again, anywhere outside or Escape just closes it (no reload).
 * Self-contained: no app-specific contexts so the file can be dropped into
 * every sibling repo verbatim.
 */

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, LineChart, Wallet, CalendarCheck2, Home, Ticket } from "lucide-react";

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
  { id: "invest", label: "Smart Invest", Icon: LineChart },
  { id: "finance", label: "Smart Finance", Icon: Wallet },
  { id: "planning", label: "Smart Planning", Icon: CalendarCheck2 },
  { id: "property", label: "Smart Property", Icon: Home },
  { id: "events", label: "Smart Events", Icon: Ticket },
];

const MENU_WIDTH = 240;

interface Props {
  current: SuiteAppId;
  /** solid: filled tile (default). soft: tinted tile, e.g. SmartProperty's header. */
  tone?: "solid" | "soft";
  /** md: 36 px (default). lg: 48 px. */
  size?: "md" | "lg";
  className?: string;
}

const TILE = {
  solid: "bg-primary text-primary-foreground shadow",
  soft: "bg-primary/15 text-primary",
} as const;
const SIZE = {
  md: { box: "h-9 w-9 rounded-xl", icon: "h-5 w-5" },
  lg: { box: "h-12 w-12 rounded-2xl", icon: "h-6 w-6" },
} as const;

/** The current app's icon; tap it to open the list of Smart Suite apps. */
export function SuiteAppMenu({ current, tone = "solid", size = "md", className }: Props) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const app = APPS.find((a) => a.id === current) ?? APPS[0];
  const CurrentIcon = app.Icon;

  const close = useCallback((focusButton = false) => {
    setOpen(false);
    if (focusButton) buttonRef.current?.focus();
  }, []);

  // Place the list under the icon (the list lives in <body>, so a blurred or
  // sticky header can't clip it or hide it behind other content).
  const place = useCallback(() => {
    const r = buttonRef.current?.getBoundingClientRect();
    if (!r) return;
    const left = Math.max(8, Math.min(r.left, window.innerWidth - MENU_WIDTH - 8));
    setPos({ top: r.bottom + 8, left });
  }, []);

  useLayoutEffect(() => {
    if (open) place();
  }, [open, place]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close(true);
    };
    // Follow the icon if the screen changes (rotation, address bar, scrolling).
    const onViewportChange = () => place();
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", onViewportChange);
    window.addEventListener("scroll", onViewportChange, true);
    menuRef.current?.querySelector<HTMLElement>("[data-current]")?.focus();
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onViewportChange);
      window.removeEventListener("scroll", onViewportChange, true);
    };
  }, [open, close, place]);

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`${app.label} · Smart Suite`}
        title="Smart Suite"
        className={
          `relative grid shrink-0 place-items-center transition-transform active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background ${SIZE[size].box} ${TILE[tone]} ` +
          (className ?? "")
        }
      >
        <CurrentIcon className={SIZE[size].icon} />
        <span className="absolute -bottom-1 -right-1 grid h-4 w-4 place-items-center rounded-full border border-border bg-card text-foreground shadow-sm">
          <ChevronDown className={"h-3 w-3 transition-transform " + (open ? "rotate-180" : "")} />
        </span>
      </button>

      {open &&
        pos &&
        createPortal(
          <>
            {/* Catches the tap outside so it only closes the list. */}
            <div className="fixed inset-0 z-[60]" aria-hidden onClick={() => close()} />
            <div
              ref={menuRef}
              role="menu"
              aria-label="Smart Suite"
              style={{ top: pos.top, left: pos.left, width: MENU_WIDTH }}
              className="fixed z-[61] rounded-xl border bg-card p-1 text-card-foreground shadow-xl animate-in fade-in-0 zoom-in-95 slide-in-from-top-2"
            >
              <div className="px-3 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Smart Suite
              </div>
              {APPS.map(({ id, label, Icon }) => {
                const isCurrent = id === current;
                const rowClass =
                  "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium outline-none transition-colors focus-visible:bg-accent " +
                  (isCurrent ? "bg-primary/15 text-primary" : "hover:bg-accent");
                const content = (
                  <>
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="min-w-0 flex-1 break-words">{label}</span>
                    {isCurrent && <Check className="h-4 w-4 shrink-0" />}
                  </>
                );
                return isCurrent ? (
                  <button
                    key={id}
                    type="button"
                    role="menuitem"
                    data-current
                    aria-current="page"
                    className={rowClass}
                    onClick={() => close(true)}
                  >
                    {content}
                  </button>
                ) : (
                  <a key={id} role="menuitem" href={urlFor(id)} className={rowClass}>
                    {content}
                  </a>
                );
              })}
            </div>
          </>,
          document.body,
        )}
    </>
  );
}
