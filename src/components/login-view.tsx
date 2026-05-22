"use client";

import { useRouter } from "next/navigation";
import * as React from "react";
import { Home } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { useAuth } from "@/lib/auth-context";
import { useI18n } from "@/lib/i18n";

export default function LoginView() {
  const { user, loading, signInGoogle } = useAuth();
  const { t, locale, setLocale } = useI18n();
  const router = useRouter();
  const [error, setError] = React.useState<string | null>(null);
  const [pending, setPending] = React.useState(false);

  React.useEffect(() => {
    if (!loading && user) router.replace("/calculator");
  }, [loading, user, router]);

  const onClick = async () => {
    setError(null);
    setPending(true);
    try {
      await signInGoogle();
    } catch {
      setError(t("login_error"));
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="min-h-screen grid place-items-center px-4">
      <Card className="w-full max-w-md">
        <CardHeader className="items-center text-center">
          <div className="mb-2 rounded-2xl bg-primary/15 p-3">
            <Home className="h-6 w-6 text-primary" />
          </div>
          <CardTitle className="text-xl gradient-text">{t("appTitle")}</CardTitle>
          <CardDescription>{t("login_subtitle")}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Button className="w-full" onClick={onClick} disabled={pending || loading}>
            {t("login_google")}
          </Button>
          {error && <p className="text-sm text-destructive text-center">{error}</p>}
          <button
            type="button"
            className="block w-full text-center text-xs text-muted-foreground hover:text-foreground"
            onClick={() => setLocale(locale === "pt" ? "en" : "pt")}
          >
            {t("languageToggle")}
          </button>
        </CardContent>
      </Card>
    </div>
  );
}
