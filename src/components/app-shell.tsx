"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Calculator, Home, Languages, LogOut, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SuiteSwitcher } from "@/components/suite-switcher";
import { useAuth } from "@/lib/auth-context";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export default function AppShell({ children }: { children: React.ReactNode }) {
  const { user, loading, logout } = useAuth();
  const { t, locale, setLocale } = useI18n();
  const router = useRouter();
  const pathname = usePathname();

  React.useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);

  if (loading || !user) {
    return (
      <div className="min-h-screen grid place-items-center">
        <p className="text-sm text-muted-foreground">{t("auth_loading")}</p>
      </div>
    );
  }

  const tabs = [
    { href: "/calculator", label: t("nav_calculator"), Icon: Calculator },
    { href: "/loans", label: t("nav_loans"), Icon: Wallet },
  ];

  return (
    <div className="container mx-auto max-w-7xl px-4 py-6">
      <header className="mb-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="rounded-2xl bg-primary/15 p-3">
              <Home className="h-6 w-6 text-primary" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight gradient-text">{t("appTitle")}</h1>
              <p className="text-sm text-muted-foreground">{t("appTagline")}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <SuiteSwitcher current="property" />
            <Button
              variant="outline"
              size="sm"
              onClick={() => setLocale(locale === "pt" ? "en" : "pt")}
              title={t("languageToggle")}
            >
              <Languages className="h-4 w-4" />
              {t("languageToggle")}
            </Button>
            <UserMenu
              email={user.email ?? ""}
              photoURL={user.photoURL}
              onLogout={async () => {
                await logout();
                router.replace("/login");
              }}
              signOutLabel={t("signOut")}
            />
          </div>
        </div>

        <nav
          className="inline-flex items-center gap-1 rounded-xl border bg-background/60 p-1"
          role="tablist"
          aria-label={t("appTitle")}
        >
          {tabs.map(({ href, label, Icon }) => {
            const isActive = pathname === href || pathname?.startsWith(href + "/");
            return (
              <Link
                key={href}
                href={href}
                className={cn(
                  "inline-flex items-center gap-2 rounded-lg px-3 h-9 text-sm font-medium transition-colors",
                  isActive
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-accent hover:text-foreground",
                )}
                aria-current={isActive ? "page" : undefined}
              >
                <Icon className="h-4 w-4" />
                {label}
              </Link>
            );
          })}
        </nav>
      </header>

      <main>{children}</main>
    </div>
  );
}

function UserMenu({
  email,
  photoURL,
  onLogout,
  signOutLabel,
}: {
  email: string;
  photoURL: string | null;
  onLogout: () => void | Promise<void>;
  signOutLabel: string;
}) {
  const [open, setOpen] = React.useState(false);
  const ref = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  const initial = (email || "?").charAt(0).toUpperCase();

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="h-9 w-9 rounded-full border bg-background/60 overflow-hidden grid place-items-center text-sm font-semibold hover:bg-accent transition-colors"
        aria-label={email}
        title={email}
      >
        {photoURL ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photoURL} alt={email} className="h-full w-full object-cover" />
        ) : (
          <span>{initial}</span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 mt-2 w-56 rounded-xl border bg-card shadow-lg p-2 z-20">
          <div className="px-2 py-1.5 text-xs text-muted-foreground truncate">{email}</div>
          <button
            type="button"
            className="mt-1 flex w-full items-center gap-2 rounded-lg px-2 py-2 text-sm hover:bg-accent"
            onClick={() => {
              setOpen(false);
              void onLogout();
            }}
          >
            <LogOut className="h-4 w-4" />
            {signOutLabel}
          </button>
        </div>
      )}
    </div>
  );
}
