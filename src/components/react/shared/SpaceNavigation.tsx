import { useTranslate, useLocalizedPath } from "@/infrastructure/i18n/context";
import type { AvailableLanguages } from "@/infrastructure/i18n/locales";
import { Icon } from "./Icon";

interface SpaceNavigationProps {
  spaceId: string | undefined;
  spaceName?: string;
  currentTab?: "overview" | "environments" | "features" | "permissions";
  subPage?: {
    name: string;
    path?: string;
  };
  initialLocale?: AvailableLanguages;
}

export default function SpaceNavigation({
  spaceId,
  spaceName,
  currentTab = "overview",
  subPage,
  initialLocale,
}: SpaceNavigationProps) {
  const t = useTranslate(initialLocale);
  const l = useLocalizedPath();

  const tabs = [
    { id: "overview", label: t("common.overview"), path: `/spaces/${spaceId}` },
    { id: "environments", label: t("navigation.environments"), path: `/spaces/${spaceId}/environments` },
    { id: "features", label: t("navigation.flags"), path: `/spaces/${spaceId}/features` },
    { id: "permissions", label: t("spaces.accessControl"), path: `/spaces/${spaceId}/permissions` },
  ];

  return (
    <div className="mb-8">
      <div className="mb-4">
        <a
          href={l("/spaces")}
          className="inline-flex items-center gap-1.5 min-h-11 text-fg-muted hover:text-fg text-xs font-medium transition-colors"
        >
          <Icon name="ArrowRight" size={12} className="rotate-180" />
          {t("spaces.backToSpace")}
        </a>
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <a
            href={l(`/spaces/${spaceId}`)}
            className="text-xl sm:text-2xl font-bold text-fg hover:text-accent transition-colors tracking-tight"
            title={t("spaces.goOverview")}
          >
            {spaceName || t("spaces.spaceLabel", { id: spaceId || "" })}
          </a>
          {subPage && (
            <>
              <span className="text-fg-muted hidden sm:inline" aria-hidden="true">/</span>
              <h1 className="text-xl sm:text-2xl font-bold text-fg-secondary tracking-tight">
                {subPage.name}
              </h1>
            </>
          )}
        </div>
      </div>

      <div className="sticky top-16 z-30 -mx-4 sm:-mx-6 lg:-mx-8 px-4 sm:px-6 lg:px-8 bg-bg-base/90 backdrop-blur-md border-b border-line">
        <nav className="grid grid-flow-col auto-cols-fr sm:flex sm:gap-1 max-w-xl sm:max-w-none" role="tablist">
          {tabs.map((tab) => {
            const isActive = currentTab === tab.id;
            return (
              <a
                key={tab.id}
                href={tab.path}
                role="tab"
                aria-selected={isActive}
                className={`h-11 inline-flex items-center justify-center px-3 text-xs sm:text-sm font-medium whitespace-nowrap border-b-2 transition-colors ${
                  isActive
                    ? "text-fg border-accent"
                    : "text-fg-muted border-transparent hover:text-fg"
                }`}
              >
                {tab.label}
              </a>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
