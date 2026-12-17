import { useState } from "react";
import { Icon } from "@/components/react/shared/Icon";
import { useTranslate, useLocalizedPath } from "@/infrastructure/i18n/context";
import type { AvailableLanguages } from "@/infrastructure/i18n/locales";
import { Button } from "@/components/react/ui/Button";
import { Input } from "@/components/react/ui/Input";
import { Card } from "@/components/react/ui/Card";

interface LoginFormProps {
  redirectUrl?: string;
  initialLocale?: AvailableLanguages;
}

export default function LoginForm({ redirectUrl = "/spaces", initialLocale }: LoginFormProps) {
  const t = useTranslate(initialLocale);
  const l = useLocalizedPath();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<{ username?: string; password?: string }>({});
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");

    const nextFieldErrors: { username?: string; password?: string } = {};
    if (!username.trim()) nextFieldErrors.username = t("auth.username");
    if (!password.trim()) nextFieldErrors.password = t("auth.password");
    setFieldErrors(nextFieldErrors);

    if (!username.trim() || !password.trim()) {
      setError('Please enter both username and password');
      return;
    }

    setIsLoading(true);

    try {
      const payload = { username, password, redirectUrl };
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(payload),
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
        if (response.status === 403) {
          setError(t("auth.verificationRequired"));
        } else {
          setError(data.error || data.message || t('auth.authenticationFailed'));
        }
        return;
      }

      const finalRedirectUrl = data.data?.redirectUrl || redirectUrl;
      window.location.href = finalRedirectUrl;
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

        <Input
          id="username"
          name="username"
          label={t('auth.username')}
          type="text"
          autoComplete="username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          required
          error={fieldErrors.username ? t('auth.incompleteProfile') : undefined}
          placeholder={t('auth.usernamePlaceholder')}
        />

        <div>
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <label htmlFor="password" className="block text-xs font-medium text-fg-secondary">
              {t('auth.password')}
            </label>
            <a href={l("/forgot-password")} className="inline-flex min-h-11 items-center text-xs text-accent hover:underline">
              {t('auth.forgotPassword')}
            </a>
          </div>
          <Input
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            error={fieldErrors.password ? t('auth.incompleteProfile') : undefined}
            placeholder="••••••••"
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
        </div>

        <Button
          type="submit"
          loading={isLoading}
          aria-label="Sign in"
          className="w-full"
        >
          <span>{t('auth.signInButton')}</span>
          <Icon name="ArrowRight" size={16} />
        </Button>

        <div className="pt-5 border-t border-line flex flex-col items-center gap-3">
          <p className="text-fg-muted text-sm">
            {t('auth.noAccountYet')}{" "}
            <a
              href={l("/create-account")}
              className="text-accent font-medium hover:underline"
            >
              {t('auth.createOne')}
            </a>
          </p>
          <a href={l("/privacy")} className="min-h-11 inline-flex items-center text-xs text-fg-muted hover:text-fg">
            {t('auth.legalLink')}
          </a>
        </div>
      </form>
    </Card>
  );
}
