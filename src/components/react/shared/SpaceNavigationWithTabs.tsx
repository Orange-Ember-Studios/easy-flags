import { useTranslate, useLocalizedPath } from "@/infrastructure/i18n/context";
import type { AvailableLanguages } from "@/infrastructure/i18n/locales";
import { Icon } from "@/components/react/shared/Icon";

interface SpaceNavigationWithTabsProps {
  spaceId: string | undefined;
  spaceName?: string;
  currentTab?: "overview" | "environments" | "features" | "permissions";
  permissionSubTab?: "space" | "features" | "domains";
  onPermissionSubTabChange?: (tab: "space" | "features" | "domains") => void;
  canManageFeaturePermissions?: boolean;
  canManageDomains?: boolean;
  children?: React.ReactNode;
  initialLocale?: AvailableLanguages;
}

export default function SpaceNavigationWithTabs({
  spaceId,
  spaceName,
  currentTab = "overview",
  permissionSubTab = "space",
  onPermissionSubTabChange,
  canManageFeaturePermissions = false,
  canManageDomains = false,
  children,
  initialLocale,
}: SpaceNavigationWithTabsProps) {
  const t = useTranslate(initialLocale);
  const l = useLocalizedPath();

  const tabs = [
    { id: "overview", label: t("common.overview"), path: `/spaces/${spaceId}` },
    { id: "environments", label: t("navigation.environments"), path: `/spaces/${spaceId}/environments` },
    { id: "features", label: t("navigation.flags"), path: `/spaces/${spaceId}/features` },
    { id: "permissions", label: t("spaces.accessControl"), path: `/spaces/${spaceId}/permissions` },
  ];

  const subTabClass = (active: boolean) =>
    `min-h-11 px-4 rounded-md text-sm font-medium transition-colors inline-flex items-center gap-2 ${
      active
        ? "bg-surface-1 text-fg shadow-sm border border-line"
        : "text-fg-muted hover:text-fg border border-transparent"
    }`;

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
        <a
          href={l(`/spaces/${spaceId}`)}
          className="block text-xl sm:text-2xl font-bold text-fg hover:text-accent transition-colors tracking-tight"
          title={t("spaces.goOverview")}
        >
          {spaceName || t("spaces.spaceLabel", { id: spaceId || "" })}
        </a>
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

      {currentTab === "permissions" && (canManageFeaturePermissions || canManageDomains) && (
        <div className="inline-flex gap-1 p-1 mt-4 bg-surface-2 border border-line rounded-lg">
          <button
            onClick={() => onPermissionSubTabChange?.("space")}
            aria-pressed={permissionSubTab === "space"}
            className={subTabClass(permissionSubTab === "space")}
          >
            {t("spaces.teamMembership")}
          </button>
          {canManageFeaturePermissions && (
            <button
              onClick={() => onPermissionSubTabChange?.("features")}
              aria-pressed={permissionSubTab === "features"}
              className={subTabClass(permissionSubTab === "features")}
            >
              <Icon name="Shield" size={16} /> {t("spaces.rolePermissions")}
            </button>
          )}
          {canManageDomains && (
            <button
              onClick={() => onPermissionSubTabChange?.("domains")}
              aria-pressed={permissionSubTab === "domains"}
              className={subTabClass(permissionSubTab === "domains")}
            >
              <Icon name="Globe" size={16} /> {t("domainSettings.tab")}
            </button>
          )}
        </div>
      )}

      {children}
    </div>
  );
}
