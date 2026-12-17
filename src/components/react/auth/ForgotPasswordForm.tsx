import { useState } from "react";
import { Icon } from "@/components/react/shared/Icon";
import { useTranslate, useLocalizedPath } from "@/infrastructure/i18n/context";
import type { AvailableLanguages } from "@/infrastructure/i18n/locales";
import { Button } from "@/components/react/ui/Button";
import { Input } from "@/components/react/ui/Input";
import { Card } from "@/components/react/ui/Card";

interface ForgotPasswordFormProps {
  redirectUrl?: string;
  initialLocale?: AvailableLanguages;
}

export default function ForgotPasswordForm({ redirectUrl = "/spaces", initialLocale }: ForgotPasswordFormProps) {
  const t = useTranslate(initialLocale);
  const l = useLocalizedPath();
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!email.trim()) {
      setError(t('auth.noResults'));
      return;
    }

    setIsLoading(true);

    try {
      const response = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email }),
      });

      const text = await response.text();
      let data;
      try {
        data = JSON.parse(text);
      } catch {
        setError(t('auth.networkDesync'));
        return;
      }

      if (!response.ok) {
        setError(data.error || data.message || t('auth.noResults'));
        return;
      }

      setSuccess(data.message || t('auth.passwordResetSuccess'));
    } catch (err) {
      setError(t('auth.terminalLinkLost'));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Card className="w-full max-w-[400px] mx-auto p-6 sm:p-8">
      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        {error && (
          <div className="p-3 bg-bad/10 border border-bad/20 rounded-md flex items-center gap-2" role="alert">
            <div className="text-bad shrink-0">
              <Icon name="AlertTriangle" size={16} />
            </div>
            <p className="text-bad text-sm">
              {error}
            </p>
          </div>
        )}
        {success && (
          <div className="p-3 bg-ok/10 border border-ok/20 rounded-md flex items-center gap-2" role="status">
            <div className="text-ok shrink-0">
              <Icon name="Check" size={16} />
            </div>
            <p className="text-ok text-sm">
              {success}
            </p>
          </div>
        )}

        <Input
          id="email"
          name="email"
          type="email"
          label={t('auth.email')}
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          placeholder={t('auth.emailPlaceholder')}
        />

        <Button
          type="submit"
          loading={isLoading}
          aria-label="Send reset link"
          className="w-full"
        >
          <span>{t('auth.sendResetLink')}</span>
          <Icon name="ArrowRight" size={16} />
        </Button>

        <div className="pt-5 border-t border-line text-center">
          <p className="text-fg-muted text-sm">
            {t('auth.backToLogin')}{" "}
            <a
              href={l("/login")}
              className="text-accent font-medium hover:underline"
            >
              {t('auth.signIn')}
            </a>
          </p>
        </div>
      </form>
    </Card>
  );
}
