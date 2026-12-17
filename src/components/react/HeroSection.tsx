import { useTranslate, useLocalizedPath } from "@/infrastructure/i18n/context";
import type { AvailableLanguages } from "@/infrastructure/i18n/locales";
import { Icon } from "@/components/react/shared/Icon";

interface HeroSectionProps {
  initialLocale?: AvailableLanguages;
}

export default function HeroSection({ initialLocale }: HeroSectionProps) {
  const t = useTranslate(initialLocale);
  const l = useLocalizedPath();

  return (
    <section className="relative px-4 pt-10 pb-16 md:pt-16 md:pb-20">
      <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-2 items-center gap-10 lg:gap-16">
        <div className="text-center lg:text-left">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-accent/10 border border-accent/20 text-accent text-xs font-semibold tracking-wide mb-6">
            <span className="relative flex h-2 w-2">
              <span className="relative inline-flex rounded-full h-2 w-2 bg-accent"></span>
            </span>
            {t('hero.badge')}
          </div>

          <h1 className="hero-title font-bold mb-5 text-fg">
            {t('hero.title')}{" "}
            <span className="text-gradient">{t('hero.titleStress')}</span>
          </h1>

          <p className="text-lg text-fg-secondary mb-8 max-w-xl mx-auto lg:mx-0 leading-relaxed">
            {t('hero.description')}
          </p>

          <div className="flex flex-col sm:flex-row gap-3 justify-center lg:justify-start mb-8">
            <a
              href={l("/create-account")}
              className="btn-primary group gap-2"
              aria-label={t('hero.getStarted')}
            >
              {t('hero.getStarted')}
              <Icon
                name="ArrowRight"
                size={18}
                className="group-hover:translate-x-0.5 transition-transform"
              />
            </a>
            <a href={l("/docs")} className="btn-secondary" aria-label={t('hero.documentation')}>
              {t('hero.documentation')}
            </a>
          </div>

          <div className="trust-strip justify-center lg:justify-start">
            <span>{t('hero.trustUptime')}</span>
            <span>{t('hero.trustLatency')}</span>
            <span>{t('hero.trustSecurity')}</span>
          </div>
        </div>

        <div className="order-last w-full flex items-center justify-center">
          <img
            src="/illustrations/hero.svg"
            alt={t('hero.illustrationAlt')}
            width="560"
            height="340"
            className="w-full max-w-[280px] sm:max-w-md lg:max-w-lg h-auto rounded-xl border border-line shadow-xl"
          />
        </div>
      </div>
    </section>
  );
}
