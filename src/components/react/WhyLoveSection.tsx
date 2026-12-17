import { useTranslate } from "@/infrastructure/i18n/context";
import type { AvailableLanguages } from "@/infrastructure/i18n/locales";
import { Icon } from "@/components/react/shared/Icon";
import type { IconName } from "@/components/react/shared/Icon";

interface Feature {
  icon: IconName;
  title: string;
  description: string;
}

interface WhyLoveSectionProps {
  initialLocale?: AvailableLanguages;
}

export default function WhyLoveSection({ initialLocale }: WhyLoveSectionProps) {
  const t = useTranslate(initialLocale);

  const features: Feature[] = [
    {
      icon: "Rocket",
      title: t('whyLove.instantRollback'),
      description: t('whyLove.instantRollbackDesc'),
    },
    {
      icon: "Users",
      title: t('whyLove.targetedRollout'),
      description: t('whyLove.targetedRolloutDesc'),
    },
    {
      icon: "Activity",
      title: t('whyLove.realTimeAnalytics'),
      description: t('whyLove.realTimeAnalyticsDesc'),
    },
    {
      icon: "Shield",
      title: t('whyLove.enterpriseSecurity'),
      description: t('whyLove.enterpriseSecurityDesc'),
    },
    {
      icon: "Zap",
      title: t('whyLove.highPerformance'),
      description: t('whyLove.highPerformanceDesc'),
    },
    {
      icon: "ExternalLink",
      title: t('whyLove.easyIntegration'),
      description: t('whyLove.easyIntegrationDesc'),
    },
  ];

  return (
    <section className="section-y max-w-3xl mx-auto px-4" aria-labelledby="features-heading">
      <div className="text-center mb-10">
        <h2 id="features-heading" className="section-title">
          {t('whyLove.title')}
        </h2>
        <p className="text-fg-secondary max-w-2xl mx-auto leading-relaxed">
          {t('whyLove.subtitle')}
        </p>
      </div>

      <div className="divide-y divide-line border-y border-line">
        {features.map((feature) => (
          <details key={feature.title} className="group">
            <summary className="flex items-center gap-4 min-h-14 py-3 cursor-pointer list-none [&::-webkit-details-marker]:hidden">
              <span className="w-10 h-10 shrink-0 rounded-md bg-accent/10 border border-accent/20 flex items-center justify-center text-accent">
                <Icon name={feature.icon} size={20} />
              </span>
              <span className="flex-1 text-base font-semibold text-fg">{feature.title}</span>
              <Icon
                name="ChevronDown"
                size={18}
                className="text-fg-muted transition-transform group-open:rotate-180"
              />
            </summary>
            <p className="pb-4 pl-14 text-sm text-fg-secondary leading-relaxed">
              {feature.description}
            </p>
          </details>
        ))}
      </div>
    </section>
  );
}
