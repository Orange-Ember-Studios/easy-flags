import { useState } from "react";
import { Icon } from "@/components/react/shared/Icon";
import { useTranslate, useLocalizedPath } from "@/infrastructure/i18n/context";
import type { AvailableLanguages } from "@/infrastructure/i18n/locales";
import { Button } from "@/components/react/ui/Button";
import { Input } from "@/components/react/ui/Input";
import { Card } from "@/components/react/ui/Card";

interface RegisterFormProps {
  initialLocale?: AvailableLanguages;
}

export default function RegisterForm({ initialLocale }: RegisterFormProps) {
  const t = useTranslate(initialLocale);
  const l = useLocalizedPath();
  const [formData, setFormData] = useState({
    username: "",
    email: "",
    password: "",
    confirmPassword: "",
  });
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.currentTarget;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");

    if (formData.password !== formData.confirmPassword) {
      setError(t("auth.passphraseMismatch"));
      return;
    }

    if (
      !formData.username.trim() ||
      !formData.email.trim() ||
      !formData.password.trim()
    ) {
      setError(t("auth.incompleteProfile"));
      return;
    }

    setIsLoading(true);

    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          username: formData.username,
          email: formData.email,
          password: formData.password,
        }),
      });

      const data = (await response.json()) as { error?: string; message?: string };

      if (!response.ok) {
        setError(data.error || data.message || t("auth.enrollmentFailed"));
        return;
      }

      setIsSuccess(true);
    } catch (err) {
      setError(t("auth.networkUplinkFailure"));
    } finally {
      setIsLoading(false);
    }
  };

  if (isSuccess) {
    return (
      <Card className="w-full max-w-[400px] mx-auto p-6 sm:p-8 text-center space-y-6">
        <div className="w-14 h-14 bg-accent/10 border border-accent/20 rounded-full flex items-center justify-center mx-auto text-accent">
          <Icon name="Mail" size={28} />
        </div>
        <div>
          <h2 className="text-xl font-semibold text-fg mb-2">{t("auth.uplinkEstablished")}</h2>
          <p className="text-fg-secondary text-sm leading-relaxed">
            {t("auth.verificationSent")} <span className="text-fg font-medium">{formData.email}</span>. {t("auth.verificationSentSuffix")}
          </p>
        </div>
        <div className="pt-5 border-t border-line">
          <a
            href={l("/login")}
            className="inline-flex w-full min-h-11 items-center justify-center gap-2 rounded-md border border-line text-fg text-sm font-medium hover:bg-surface-2 transition-colors"
          >
            {t("auth.returnToLogin")} <Icon name="ArrowRight" size={16} />
          </a>
        </div>
      </Card>
    );
  }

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
          id="email"
          name="email"
          type="email"
          label={t("auth.digitalMailbox")}
          autoComplete="email"
          value={formData.email}
          onChange={handleChange}
          required
          placeholder={t("auth.emailPlaceholder")}
        />

        <Input
          id="username"
          name="username"
          type="text"
          label={t("auth.uniqueCodename")}
          autoComplete="username"
          value={formData.username}
          onChange={handleChange}
          required
          placeholder={t("auth.usernamePlaceholder")}
        />

        <Input
          id="password"
          name="password"
          type={showPassword ? "text" : "password"}
          label={t("auth.securityKey")}
          autoComplete="new-password"
          value={formData.password}
          onChange={handleChange}
          required
          placeholder="••••••••"
          trailing={
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? t("auth.hidePassword") : t("auth.showPassword")}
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
          label={t("auth.verifyKey")}
          autoComplete="new-password"
          value={formData.confirmPassword}
          onChange={handleChange}
          required
          placeholder="••••••••"
        />

        <Button
          type="submit"
          loading={isLoading}
          className="w-full"
        >
          <span>{t("auth.initializeAccount")}</span>
          <Icon name="ArrowRight" size={16} />
        </Button>

        <div className="pt-5 border-t border-line text-center">
          <p className="text-fg-muted text-sm">
            {t("auth.existingOperator")}{" "}
            <a
              href={l("/login")}
              className="text-accent font-medium hover:underline"
            >
              {t("auth.signInAction")}
            </a>
          </p>
        </div>
      </form>
    </Card>
  );
}
