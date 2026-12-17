import { useTranslate, useLocalizedPath } from "@/infrastructure/i18n/context";
import type { AvailableLanguages } from "@/infrastructure/i18n/locales";
import { Icon } from "@/components/react/shared/Icon";

interface QuickStartSectionProps {
  initialLocale?: AvailableLanguages;
}

export default function QuickStartSection({ initialLocale }: QuickStartSectionProps) {
  const t = useTranslate(initialLocale);
  const l = useLocalizedPath();

  const resources = [
    {
      icon: <Icon name="FileText" size={20} />,
      title: t('quickstart.documentation'),
      description: t('quickstart.documentationDesc'),
      href: l("/docs"),
    },
    {
      icon: <Icon name="Zap" size={20} />,
      title: t('quickstart.apiReference'),
      description: t('quickstart.apiReferenceDesc'),
      href: l("/api-reference"),
    },
    {
      icon: <Icon name="MessageSquare" size={20} />,
      title: t('quickstart.support'),
      description: t('quickstart.supportDesc'),
      href: l("/contact"),
    },
  ];

  return (
    <section className="section-y max-w-7xl mx-auto px-4" aria-labelledby="quickstart-heading">
      <div className="text-center mb-10">
        <h2 id="quickstart-heading" className="section-title">
          {t('quickstart.title')}
        </h2>
        <p className="text-fg-secondary max-w-2xl mx-auto">
          {t('quickstart.description')}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {resources.map((resource) => (
          <a
            key={resource.href}
            href={resource.href}
            className="card group flex flex-col items-start text-left hover:border-accent/40 transition-colors"
          >
            <div className="w-10 h-10 rounded-md bg-accent/10 border border-accent/20 flex items-center justify-center text-accent mb-4">
              {resource.icon}
            </div>
            <h3 className="text-base font-semibold text-fg mb-1">
              {resource.title}
            </h3>
            <p className="text-sm text-fg-secondary leading-relaxed mb-4">
              {resource.description}
            </p>
            <div className="mt-auto flex items-center text-accent text-sm font-medium group-hover:translate-x-0.5 transition-transform">
              {t('quickstart.explore')} <Icon name="ChevronRight" size={16} className="ml-1" />
            </div>
          </a>
        ))}
      </div>
    </section>
  );
}
