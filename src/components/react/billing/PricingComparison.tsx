import { useState } from "react";
import type { PricingPlan } from "@domain/entities";
import { useTranslate } from "@/infrastructure/i18n/context";
import type { AvailableLanguages } from "@/infrastructure/i18n/locales";
import { Icon } from "@/components/react/shared/Icon";

interface PricingComparisonProps {
  plans: PricingPlan[];
  initialLocale?: AvailableLanguages;
  currentPlanId?: number;
}

interface Row {
  key: string;
  label: string;
  values: Record<string, string>;
}

export default function PricingComparison({ plans, initialLocale, currentPlanId }: PricingComparisonProps) {
  const t = useTranslate(initialLocale);
  const [expanded, setExpanded] = useState<string | null>(null);

  const allLimitNames = Array.from(
    new Set(plans.flatMap((plan) => (plan.limits || []).map((limit) => limit.limit_name))),
  );

  const planHasLimit = (plan: PricingPlan, limitName: string) =>
    (plan.limits || []).some((limit) => limit.limit_name === limitName);

  const limitValue = (plan: PricingPlan, limitName: string) => {
    const limit = (plan.limits || []).find((item) => item.limit_name === limitName);
    return limit ? String(limit.limit_value) : "—";
  };

  const featureRows: Row[] = allLimitNames.map((limitName) => ({
    key: limitName,
    label: limitName,
    values: Object.fromEntries(plans.map((plan) => [plan.slug, limitValue(plan, limitName)])),
  }));

  return (
    <section className="mt-16" aria-labelledby="comparison-heading">
      <h2 id="comparison-heading" className="section-title text-center">
        {t("billing.compareTitle")}
      </h2>

      <div className="hidden md:block overflow-x-auto mt-6">
        <table className="w-full text-sm border-collapse">
          <caption className="sr-only">{t("billing.compareTitle")}</caption>
          <thead>
            <tr className="border-b border-line">
              <th scope="col" className="text-left py-3 px-4 font-medium text-fg-muted">
                {t("billing.featureColumn")}
              </th>
              {plans.map((plan) => (
                <th key={plan.id} scope="col" className="py-3 px-4 text-center font-semibold text-fg">
                  {plan.name}
                  {currentPlanId === plan.id && (
                    <span className="block text-[10px] font-medium text-accent uppercase tracking-wide">
                      {t("billing.currentPlan")}
                    </span>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {featureRows.map((row) => (
              <tr key={row.key} className="border-b border-line">
                <th scope="row" className="text-left py-3 px-4 font-normal text-fg-secondary">
                  {row.label}
                </th>
                {plans.map((plan) => (
                  <td key={plan.id} className="py-3 px-4 text-center text-fg">
                    {planHasLimit(plan, row.key) ? row.values[plan.slug] : "—"}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="md:hidden mt-6 space-y-3">
        {plans.map((plan) => {
          const isExpanded = expanded === plan.slug;
          return (
            <div key={plan.id} className="border border-line rounded-lg bg-surface-1">
              <div className="flex items-center justify-between gap-3 p-4">
                <div>
                  <p className="font-semibold text-fg">{plan.name}</p>
                  {currentPlanId === plan.id && (
                    <p className="text-[10px] font-medium text-accent uppercase tracking-wide">
                      {t("billing.currentPlan")}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setExpanded(isExpanded ? null : plan.slug)}
                  aria-expanded={isExpanded}
                  aria-controls={`plan-details-${plan.slug}`}
                  className="min-h-11 px-3 inline-flex items-center gap-1 text-sm text-accent font-medium"
                >
                  {isExpanded ? t("billing.hideAll") : t("billing.seeAll")}
                  <Icon name="ChevronDown" size={16} className={isExpanded ? "rotate-180 transition-transform" : "transition-transform"} />
                </button>
              </div>
              {isExpanded && (
                <ul id={`plan-details-${plan.slug}`} className="px-4 pb-4 space-y-2 text-sm border-t border-line pt-3">
                  {(plan.features || []).map((feature, index) => (
                    <li key={index} className="flex items-start gap-2 text-fg-secondary">
                      <Icon name="Check" size={14} className="text-ok mt-0.5 shrink-0" />
                      {feature.feature_name}
                    </li>
                  ))}
                  {allLimitNames.map((limitName) => (
                    <li key={limitName} className="flex items-center justify-between gap-2 text-fg-secondary">
                      <span>{limitName}</span>
                      <span className="text-fg font-medium">{planHasLimit(plan, limitName) ? limitValue(plan, limitName) : "—"}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
