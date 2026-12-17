import { useTranslate } from "@/infrastructure/i18n/context";
import type { AvailableLanguages } from "@/infrastructure/i18n/locales";
import { Icon } from "@/components/react/shared/Icon";

interface LandingFaqProps {
  initialLocale?: AvailableLanguages;
}

export default function LandingFaq({ initialLocale }: LandingFaqProps) {
  const t = useTranslate(initialLocale);

  const items = [
    { q: t("landingFaq.q1"), a: t("landingFaq.a1") },
    { q: t("landingFaq.q2"), a: t("landingFaq.a2") },
    { q: t("landingFaq.q3"), a: t("landingFaq.a3") },
    { q: t("landingFaq.q4"), a: t("landingFaq.a4") },
  ];

  return (
    <section className="section-y max-w-3xl w-full mx-auto px-4" aria-labelledby="faq-heading">
      <div className="text-center mb-10">
        <h2 id="faq-heading" className="section-title">
          {t("landingFaq.title")}
        </h2>
        <p className="text-fg-secondary">{t("landingFaq.subtitle")}</p>
      </div>

      <div className="divide-y divide-line border-y border-line">
        {items.map((item, index) => (
          <details key={index} className="group">
            <summary className="flex items-center gap-4 min-h-14 py-3 cursor-pointer list-none [&::-webkit-details-marker]:hidden">
              <span className="flex-1 text-base font-medium text-fg text-left">{item.q}</span>
              <Icon
                name="ChevronDown"
                size={18}
                className="text-fg-muted transition-transform group-open:rotate-180"
              />
            </summary>
            <p className="pb-4 text-sm text-fg-secondary leading-relaxed">{item.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
