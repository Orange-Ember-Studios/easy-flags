import { useState } from "react";
import { authFetch } from "@/infrastructure/auth/auth-fetch";
import { useTranslate } from "@/infrastructure/i18n/context";
import type { AvailableLanguages } from "@/infrastructure/i18n/locales";
import { Icon } from "@/components/react/shared/Icon";

interface DomainSettingsViewProps {
  spaceId: string | undefined;
  initialDomains?: string[];
  canManage: boolean;
  initialLocale?: AvailableLanguages;
}

type SaveState = "idle" | "saving" | "saved" | "error";

export default function DomainSettingsView({
  spaceId,
  initialDomains = [],
  canManage,
  initialLocale,
}: DomainSettingsViewProps) {
  const t = useTranslate(initialLocale);
  const [draft, setDraft] = useState(initialDomains.join("\n"));
  const [saved, setSaved] = useState(initialDomains.join("\n"));
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [message, setMessage] = useState("");

  const handleSave = async () => {
    if (!spaceId || !canManage) return;
    setSaveState("saving");
    setMessage("");
    try {
      const response = await authFetch(`/api/spaces/${spaceId}/settings`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ allowed_domains: draft }),
      });
      const payload = (await response.json()) as {
        success?: boolean;
        data?: { allowed_domains?: string[] };
        error?: string;
      };
      if (!response.ok) {
        setSaveState("error");
        setMessage(payload.error || t("domainSettings.saveError"));
        return;
      }
      const next = (payload.data?.allowed_domains ?? []).join("\n");
      setDraft(next);
      setSaved(next);
      setSaveState("saved");
      setMessage(t("domainSettings.saved"));
    } catch {
      setSaveState("error");
      setMessage(t("domainSettings.saveError"));
    }
  };

  const isDirty = draft !== saved;

  return (
    <div className="card">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-8 gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-cyan-500/10 flex items-center justify-center border border-cyan-500/20">
            <Icon name="Globe" size={24} className="text-cyan-400" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-fg tracking-tight">
              {t("domainSettings.title")}
            </h2>
            <p className="text-xs font-bold uppercase tracking-widest text-fg-muted mt-0.5">
              {t("domainSettings.subtitle")}
            </p>
          </div>
        </div>
        <button
          onClick={handleSave}
          disabled={!canManage || !isDirty || saveState === "saving"}
          className="btn-primary px-6! py-2.5! text-sm disabled:opacity-50"
        >
          <Icon name="Save" size={14} className="inline mr-2" />
          {saveState === "saving" ? t("domainSettings.saving") : t("domainSettings.save")}
        </button>
      </div>

      <p className="text-sm text-fg-muted mb-4 leading-relaxed">
        {t("domainSettings.description")}
      </p>

      <label
        htmlFor="allowed-domains"
        className="block text-[10px] font-black uppercase tracking-[0.2em] text-fg-muted mb-2"
      >
        {t("domainSettings.label")}
      </label>
      <textarea
        id="allowed-domains"
        value={draft}
        onChange={(event) => {
          setDraft(event.target.value);
          setSaveState("idle");
          setMessage("");
        }}
        readOnly={!canManage}
        rows={6}
        spellCheck={false}
        placeholder={t("domainSettings.placeholder")}
        className="w-full bg-surface-1 border border-line rounded-2xl px-4 py-3.5 text-fg font-mono text-sm placeholder-fg-muted focus:outline-none focus:ring-4 focus:ring-cyan-500/10 focus:border-cyan-500/50 transition-all"
      />

      <div className="mt-3 flex items-center gap-2 text-xs text-fg-muted">
        <Icon name="Info" size={14} />
        <span>{t("domainSettings.hint")}</span>
      </div>

      {!canManage && (
        <div className="mt-4 p-3 bg-amber-500/5 border border-amber-500/10 rounded-xl flex gap-2 text-[11px] text-fg-muted">
          <Icon name="Lock" size={14} className="text-amber-400 shrink-0" />
          {t("domainSettings.readOnly")}
        </div>
      )}

      {message && (
        <div
          className={`mt-4 p-3 rounded-xl border flex gap-2 text-xs font-medium ${
            saveState === "error"
              ? "bg-red-500/10 border-red-500/20 text-red-400"
              : "bg-green-500/10 border-green-500/20 text-green-400"
          }`}
        >
          <Icon name={saveState === "error" ? "AlertTriangle" : "Check"} size={14} className="shrink-0" />
          {message}
        </div>
      )}
    </div>
  );
}
