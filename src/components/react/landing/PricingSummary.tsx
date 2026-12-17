import { useState } from "react";
import { useTranslate, useLocalizedPath } from "@/infrastructure/i18n/context";
import type { AvailableLanguages } from "@/infrastructure/i18n/locales";
import { Icon } from "@/components/react/shared/Icon";

interface PricingSummaryProps {
  initialLocale?: AvailableLanguages;
}

const plans = [
  { slug: "lab", priceUsd: 0, priceCop: 0, icon: "Box" as const },
  { slug: "basic", priceUsd: 19, priceCop: 79000, icon: "Zap" as const },
  { slug: "pro", priceUsd: 49, priceCop: 199000, icon: "Shield" as const },
];

export default function PricingSummary({ initialLocale }: PricingSummaryProps) {
  const t = useTranslate(initialLocale);
  const l = useLocalizedPath();
  const locale = initialLocale || "en";
  const [period, setPeriod] = useState<"monthly" | "yearly">("monthly");

  const currencyByLocale: Record<string, string> = { en: "USD", es: "COP", fr: "EUR" };
  const currency = currencyByLocale[locale] ?? "USD";

  const formatAmount = (usd: number, cop: number) => {
    if (usd === 0) return t("billing.free");
    const amount = currency === "COP" ? cop : currency === "EUR" ? Math.round(usd * 0.92) : usd;
    const monthly = period === "yearly" ? amount * 0.8 : amount;
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      maximumFractionDigits: currency === "COP" ? 0 : 0,
    }).format(Math.round(monthly));
  };

  return (
    <section className="section-y max-w-7xl mx-auto px-4" aria-labelledby="pricing-heading">
      <div className="text-center mb-10">
        <h2 id="pricing-heading" className="section-title">
          {t("landingPricing.title")}
        </h2>
        <p className="text-fg-secondary max-w-xl mx-auto mb-6">
          {t("landingPricing.subtitle")}
        </p>
        <div
          role="group"
          aria-label={t("landingPricing.billingPeriod")}
          className="inline-flex p-1 rounded-lg border border-line bg-surface-1"
        >
          <button
            type="button"
            aria-pressed={period === "monthly"}
            onClick={() => setPeriod("monthly")}
            className={`min-h-11 px-4 rounded-md text-sm font-medium transition-colors ${
              period === "monthly" ? "bg-accent text-[#04121a]" : "text-fg-secondary hover:text-fg"
            }`}
          >
            {t("landingPricing.monthly")}
          </button>
          <button
            type="button"
            aria-pressed={period === "yearly"}
            onClick={() => setPeriod("yearly")}
            className={`min-h-11 px-4 rounded-md text-sm font-medium transition-colors ${
              period === "yearly" ? "bg-accent text-[#04121a]" : "text-fg-secondary hover:text-fg"
            }`}
          >
            {t("landingPricing.yearly")}
            <span className="ml-2 text-xs opacity-80">-20%</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-10">
        {plans.map((plan) => (
          <div
            key={plan.slug}
            className={`card flex flex-col ${plan.slug === "pro" ? "border-accent/40" : ""}`}
          >
            <div className="flex items-center gap-3 mb-4">
              <span className="w-10 h-10 rounded-md bg-accent/10 border border-accent/20 flex items-center justify-center text-accent">
                <Icon name={plan.icon} size={20} />
              </span>
              <h3 className="text-lg font-semibold text-fg">
                {t(`billing.plans.${plan.slug}.name`)}
              </h3>
            </div>
            <p className="text-3xl font-bold text-fg font-display mb-1">
              {formatAmount(plan.priceUsd, plan.priceCop)}
            </p>
            <p className="text-sm text-fg-muted mb-6">
              {period === "yearly" ? t("landingPricing.perMonthYearly") : t("billing.perMonth")}
            </p>
            <p className="text-sm text-fg-secondary leading-relaxed mb-6 flex-1">
              {t(`billing.plans.${plan.slug}.description`)}
            </p>
            <a href={l("/billing")} className="btn-secondary w-full text-sm">
              {t("landingPricing.viewPlan")}
            </a>
          </div>
        ))}
      </div>

      <div className="text-center">
        <a href={l("/billing")} className="btn-primary gap-2">
          {t("landingPricing.compareAll")}
          <Icon name="ArrowRight" size={16} />
        </a>
      </div>
    </section>
  );
}
