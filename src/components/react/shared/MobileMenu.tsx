import { useState } from "react";
import { MobileMenuPortal } from "./MobileMenuPortal";
import { Icon } from "./Icon";
import { FlagIcon } from "./FlagIcon";

interface NavItem {
  href: string;
  label: string;
  showFor: boolean;
}

interface MobileMenuProps {
  navItems: {
    pricing: NavItem;
    spaces: NavItem;
    metrics: NavItem;
    planUsage: NavItem;
    alerts: NavItem;
    docs: NavItem;
    apiReference: NavItem;
    login: NavItem;
  };
  user?: { username: string } | null;
  t: {
    navigation: {
      product: string;
      resources: string;
    };
  };
  lang: string;
  currentPath: string;
}

const LANGUAGES = [
  { code: "en", name: "English" },
  { code: "es", name: "Español" },
  { code: "fr", name: "Français" },
];

const HEADER_BUTTON_ID = "mobile-menu-button";

export default function MobileMenu({ navItems, user, t, lang, currentPath }: MobileMenuProps) {
  const [isOpen, setIsOpen] = useState(false);

  const bindTrigger = (node: HTMLSpanElement | null) => {
    if (!node) return;
    const button = document.getElementById(HEADER_BUTTON_ID);
    if (button) {
      (button as HTMLButtonElement & { onclick?: () => void }).onclick = () => setIsOpen((prev) => !prev);
    }
  };

  const handleLinkClick = () => {
    setIsOpen(false);
  };

  const getLocalizedPath = (path: string) => {
    if (path === "/") return `/${lang}`;
    return `/${lang}${path}`;
  };

  const linkClass = "flex min-h-11 items-center gap-3 rounded-md px-3 text-fg-secondary hover:text-fg hover:bg-surface-2 transition-colors text-sm font-medium";

  return (
    <>
      <span ref={bindTrigger} hidden aria-hidden="true" />
      <MobileMenuPortal isOpen={isOpen} onClose={() => setIsOpen(false)}>
        <div className="flex flex-col gap-6 w-full max-w-sm mx-auto">
          {user && (
            <div className="flex items-center gap-3 pb-4 border-b border-line">
              <div className="w-10 h-10 rounded-md bg-accent flex items-center justify-center text-[#04121a] font-bold text-lg">
                {user.username.charAt(0).toUpperCase()}
              </div>
              <span className="text-fg font-medium">{user.username}</span>
            </div>
          )}

          {user ? (
            <div className="flex flex-col gap-1">
              <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-fg-muted px-3 mb-1">
                {t.navigation.product || "Product"}
              </span>
              <a href={navItems.spaces.href} onClick={handleLinkClick} className={linkClass}>
                <Icon name="Layers" size={18} className="text-accent" />
                {navItems.spaces.label}
              </a>
              <a href={navItems.metrics.href} onClick={handleLinkClick} className={linkClass}>
                <Icon name="Activity" size={18} className="text-accent" />
                {navItems.metrics.label}
              </a>
              <a href={navItems.planUsage.href} onClick={handleLinkClick} className={linkClass}>
                <Icon name="CreditCard" size={18} className="text-accent" />
                {navItems.planUsage.label}
              </a>
              <a href={navItems.alerts.href} onClick={handleLinkClick} className={linkClass}>
                <Icon name="AlertCircle" size={18} className="text-accent" />
                {navItems.alerts.label}
              </a>
            </div>
          ) : (
            <div className="flex flex-col gap-1">
              {navItems.pricing.showFor && (
                <a href={navItems.pricing.href} onClick={handleLinkClick} className={linkClass}>
                  <Icon name="CreditCard" size={18} className="text-accent" />
                  {navItems.pricing.label}
                </a>
              )}
            </div>
          )}

          <div className="flex flex-col gap-1">
            <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-fg-muted px-3 mb-1">
              {t.navigation.resources || "Resources"}
            </span>
            <a href={navItems.docs.href} onClick={handleLinkClick} className={linkClass}>
              <Icon name="Book" size={18} className="text-accent" />
              {navItems.docs.label}
            </a>
            <a href={navItems.apiReference.href} onClick={handleLinkClick} className={linkClass}>
              <Icon name="Code" size={18} className="text-accent" />
              {navItems.apiReference.label}
            </a>
          </div>

          <div className="pt-4 border-t border-line flex flex-col gap-1">
            <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-fg-muted px-3 mb-1">
              Language
            </span>
            <div className="flex items-center gap-2 px-1">
              {LANGUAGES.map((language) => (
                <a
                  key={language.code}
                  href={`/api/i18n/set-language?lang=${language.code}&redirect=${encodeURIComponent(currentPath || "/")}`}
                  aria-current={lang === language.code ? "true" : undefined}
                  className={`flex min-h-11 flex-1 items-center justify-center gap-2 rounded-md border text-sm font-semibold transition-colors ${
                    lang === language.code
                      ? "border-accent/40 bg-accent/10 text-accent"
                      : "border-line text-fg-secondary hover:text-fg hover:bg-surface-2"
                  }`}
                >
                  <FlagIcon code={language.code} className="w-4 h-3 rounded-[2px]" />
                  <span className="uppercase text-xs">{language.code}</span>
                </a>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-line flex flex-col gap-2">
            {user ? (
              <>
                <a href={getLocalizedPath("/billing")} onClick={handleLinkClick} className={linkClass}>
                  <Icon name="CreditCard" size={18} className="text-fg-muted" />
                  Billing
                </a>
                <a href={getLocalizedPath("/settings")} onClick={handleLinkClick} className={linkClass}>
                  <Icon name="Settings" size={18} className="text-fg-muted" />
                  Settings
                </a>
                <form action="/api/auth/logout" method="POST">
                  <button type="submit" className="flex min-h-11 w-full items-center gap-3 rounded-md px-3 text-bad hover:bg-bad/10 transition-colors text-sm font-medium">
                    <Icon name="LogOut" size={18} />
                    Logout
                  </button>
                </form>
              </>
            ) : (
              <>
                <a href={navItems.login.href} onClick={handleLinkClick} className="btn-secondary w-full">
                  {navItems.login.label}
                </a>
                <a href={getLocalizedPath("/create-account")} onClick={handleLinkClick} className="btn-primary w-full">
                  Get Started
                </a>
              </>
            )}
          </div>
        </div>
      </MobileMenuPortal>
    </>
  );
}
