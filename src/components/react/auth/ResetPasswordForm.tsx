import { useState } from "react";
import { Icon } from "@/components/react/shared/Icon";
import { useTranslate, useLocalizedPath } from "@/infrastructure/i18n/context";
import type { AvailableLanguages } from "@/infrastructure/i18n/locales";
import { Button } from "@/components/react/ui/Button";
import { Input } from "@/components/react/ui/Input";
import { Card } from "@/components/react/ui/Card";

interface ResetPasswordFormProps {
  token: string;
  redirectUrl?: string;
  initialLocale?: AvailableLanguages;
}

export default function ResetPasswordForm({ token, redirectUrl = "/spaces", initialLocale }: ResetPasswordFormProps) {
  const t = useTranslate(initialLocale);
  const l = useLocalizedPath();
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!newPassword.trim() || !confirmPassword.trim()) {
      setError(t('auth.noResults'));
      return;
    }

    if (newPassword !== confirmPassword) {
      setError(t('auth.noMatchPass'));
      return;
    }

    if (newPassword.length < 6) {
      setError(t('auth.shortPass'));
      return;
    }

    setIsLoading(true);

    try {
      const response = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ token, newPassword }),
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
        setError(data.error || data.message || t('auth.failedInitialize'));
        return;
      }

      setSuccess(data.message || t('auth.passwordResetSuccess'));

      setTimeout(() => {
        window.location.href = redirectUrl;
      }, 2000);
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
          id="newPassword"
          name="newPassword"
          type={showPassword ? "text" : "password"}
          label={t('auth.newPassword')}
          autoComplete="new-password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          required
          placeholder={t('auth.newPasswordPlaceholder')}
          trailing={
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? t('auth.hidePassword') : t('auth.showPassword')}
              className="h-[52px] w-11 flex items-center justify-center text-fg-muted hover:text-fg"
            >
              <Icon name={showPassword ? "EyeOff" : "Eye"} size={18} />
            </button>
          }
        />

        <Input
          id="confirmPassword"
          name="confirmPassword"
          type={showPassword ? "text" : "password"}
          label={t('auth.confirmPassword')}
          autoComplete="new-password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          required
          placeholder={t('auth.confirmPasswordPlaceholder')}
        />

        <Button
          type="submit"
          loading={isLoading}
          aria-label="Reset password"
          className="w-full"
        >
          <span>{t('auth.resetPasswordButton')}</span>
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
