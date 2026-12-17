import { useState, useMemo, useRef } from "react";
import { useTranslate, useLocalizedPath } from "@/infrastructure/i18n/context";
import type { AvailableLanguages } from "@/infrastructure/i18n/locales";

interface DocsTableOfContentsProps {
  initialLocale?: AvailableLanguages;
}

import { Icon, type IconName } from "../shared/Icon";

interface Section {
  id: string;
  title: string;
  icon: IconName;
  subsections?: { id: string; title: string }[];
}

export default function DocsTableOfContents({ initialLocale }: DocsTableOfContentsProps) {
  const t = useTranslate(initialLocale);
  const l = useLocalizedPath();
  const [isOpen, setIsOpen] = useState(false);
  const [activeId, setActiveId] = useState("");
  const drawerRef = useRef<HTMLElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const sections: Section[] = useMemo(() => [
    {
      id: "getting-started",
      title: t('docs.gettingStartedTitle'),
      icon: "Rocket",
      subsections: [
        { id: "understanding-hierarchy", title: t('docs.hierarchyTitle') },
      ],
    },
    { id: "creating-spaces", title: t('docs.managingSpacesTitle'), icon: "Box" },
    { id: "creating-features", title: t('docs.managingFeaturesTitle'), icon: "Settings" },
    { id: "environments", title: t('docs.envsTitle'), icon: "Globe" },
    { id: "targeting-rollout", title: t('docs.targetingTitle'), icon: "Target" },
    { id: "api-integration", title: t('docs.apiTitle'), icon: "Zap" },
    { id: "cors-allowed-domains", title: t('docs.corsTitle'), icon: "Shield" },
    { id: "emails-password-reset", title: t('docs.emailTitle'), icon: "Mail" },
    { id: "team-management", title: t('docs.teamTitle'), icon: "Users" },
    { id: "troubleshooting", title: t('docs.faqTitle'), icon: "HelpCircle" },
  ], [t]);

  const closeDrawer = () => {
    setIsOpen(false);
    triggerRef.current?.focus();
  };

  const handleDrawerKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      closeDrawer();
      return;
    }
    if (e.key !== "Tab" || !drawerRef.current) return;
    const focusable = drawerRef.current.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
    );
    if (focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  const handleScroll = (sectionId: string) => {
    setActiveId(sectionId);
    const element = document.getElementById(sectionId);
    if (element) {
      element.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    if (isOpen) {
      setIsOpen(false);
      triggerRef.current?.focus();
    }
  };

  return (
    <>
      <button
        ref={triggerRef}
        onClick={() => setIsOpen(true)}
        aria-expanded={isOpen}
        aria-controls="docs-toc-drawer"
        className="fixed bottom-6 right-6 lg:hidden z-40 h-12 px-4 rounded-full bg-accent text-[#04121a] font-semibold text-sm inline-flex items-center gap-2 shadow-lg"
      >
        <Icon name="Menu" size={18} />
        {t('docs.title')}
      </button>

      {isOpen && (
        <div
          className="fixed inset-0 bg-black/60 lg:hidden z-40"
          onClick={closeDrawer}
          aria-hidden="true"
        />
      )}

      <nav
        id="docs-toc-drawer"
        ref={drawerRef}
        aria-label={t('docs.title')}
        aria-hidden={!isOpen ? undefined : false}
        onKeyDown={handleDrawerKeyDown}
        className={`fixed inset-y-0 left-0 w-72 max-w-[85vw] bg-surface-1 border-r border-line p-6 overflow-y-auto z-50 transition-transform duration-300 lg:sticky lg:top-16 lg:z-10 lg:h-[calc(100vh-4rem)] lg:w-[260px] lg:shrink-0 lg:translate-x-0 lg:border-r lg:bg-transparent lg:transition-none ${
          isOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between mb-6 lg:hidden">
          <h2 className="text-sm font-semibold text-fg">{t('docs.title')}</h2>
          <button
            onClick={closeDrawer}
            aria-label={t('common.close')}
            className="w-11 h-11 flex items-center justify-center rounded-md text-fg-muted hover:text-fg hover:bg-surface-2"
          >
            <Icon name="X" size={20} />
          </button>
        </div>

        <h2 className="hidden lg:block text-xs font-bold uppercase tracking-[0.2em] text-fg-muted mb-4 px-2">
          {t('docs.title')}
        </h2>

        <ul className="space-y-1">
          {sections.map((section) => {
            const isActive = activeId === section.id || section.subsections?.some(s => s.id === activeId);

            return (
              <li key={section.id}>
                <button
                  onClick={() => handleScroll(section.id)}
                  aria-current={isActive ? "true" : undefined}
                  className={`w-full min-h-11 text-left px-3 py-2 rounded-md transition-colors flex items-center gap-3 border ${
                    isActive
                      ? "bg-accent/10 border-accent/20 text-fg font-semibold"
                      : "bg-transparent border-transparent text-fg-secondary hover:text-fg hover:bg-surface-2"
                  }`}
                >
                  <span className={isActive ? "text-accent" : "text-fg-muted"}>
                    <Icon name={section.icon} size={16} />
                  </span>
                  <span className="text-sm">{section.title}</span>
                </button>

                {section.subsections && (
                  <ul className="ml-8 mt-1 space-y-1">
                    {section.subsections.map((sub) => (
                      <li key={sub.id}>
                        <button
                          onClick={() => handleScroll(sub.id)}
                          aria-current={activeId === sub.id ? "true" : undefined}
                          className={`w-full min-h-11 text-left px-3 py-2 rounded-md text-xs transition-colors ${
                            activeId === sub.id
                              ? "text-accent font-semibold"
                              : "text-fg-muted hover:text-fg-secondary"
                          }`}
                        >
                          {sub.title}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}

          <li className="mt-4 pt-4 border-t border-line">
            <a
              href={l("/api-reference")}
              className="w-full min-h-11 text-left px-3 py-2 rounded-md transition-colors flex items-center gap-3 text-fg-secondary hover:text-fg hover:bg-surface-2"
            >
              <span className="text-fg-muted">
                <Icon name="Zap" size={16} />
              </span>
              <span className="text-sm font-semibold">{t('apiReference.title')}</span>
              <Icon name="ArrowRight" size={14} className="ml-auto" />
            </a>
          </li>
        </ul>

        <div className="mt-8 px-3 py-4 rounded-lg bg-surface-2 border border-line">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-1.5 h-1.5 rounded-full bg-accent"></div>
            <p className="text-fg text-xs font-semibold">{t('docs.proSupport') || 'Pro Support'}</p>
          </div>
          <p className="text-fg-muted text-[11px] leading-relaxed mb-3">
            {t('docs.proSupportDesc') || 'Need custom architecture help? Contact our flags experts.'}
          </p>
          <a
            href={l("/contact")}
            className="block min-h-11 leading-[2.75rem] text-center rounded-md bg-accent text-[#04121a] text-xs font-semibold hover:bg-accent-strong transition-colors"
          >
            {t('common.getHelp') || 'Get Help'}
          </a>
        </div>
      </nav>
    </>
  );
}
