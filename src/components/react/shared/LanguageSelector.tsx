import { useState } from "react";
import type { AvailableLanguages } from "@/infrastructure/i18n/locales";
import { Icon } from "@/components/react/shared/Icon";
import { FlagIcon } from "@/components/react/shared/FlagIcon";

interface LanguageSelectorProps {
  currentLang: AvailableLanguages;
  currentPath: string;
}

const languages = [
  { code: "en", name: "English" },
  { code: "es", name: "Español" },
  { code: "fr", name: "Français" },
];

export default function LanguageSelector({ currentLang, currentPath }: LanguageSelectorProps) {
  const [isOpen, setIsOpen] = useState(false);
  const currentLanguage = languages.find((l) => l.code === currentLang) || languages[0];

  return (
    <div className="relative">
      <button
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        aria-haspopup="menu"
        className="flex items-center gap-2 min-h-11 px-3 rounded-md border border-line bg-transparent hover:bg-surface-2 text-sm font-medium text-fg-secondary hover:text-fg transition-colors"
      >
        <FlagIcon code={currentLanguage.code} className="w-4 h-3 rounded-[2px]" />
        <span className="hidden sm:inline">{currentLanguage.name}</span>
        <Icon
          name="ChevronDown"
          size={14}
          className={`transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`}
        />
      </button>

      {isOpen && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setIsOpen(false)}
            aria-hidden="true"
          ></div>
          <div role="menu" className="absolute right-0 mt-2 w-48 bg-surface-1 border border-line rounded-lg shadow-2xl z-50 overflow-hidden">
            {languages.map((lang) => (
              <a
                key={lang.code}
                href={`/api/i18n/set-language?lang=${lang.code}&redirect=${encodeURIComponent(currentPath)}`}
                role="menuitem"
                aria-current={currentLang === lang.code ? "true" : undefined}
                className={`flex items-center gap-3 min-h-11 px-4 text-sm transition-colors ${
                  currentLang === lang.code
                    ? "text-accent bg-accent/5 font-medium"
                    : "text-fg-secondary hover:bg-surface-2 hover:text-fg"
                }`}
              >
                <FlagIcon code={lang.code} className="w-4 h-3 rounded-[2px]" />
                <span>{lang.name}</span>
                {currentLang === lang.code && (
                  <div className="ml-auto w-1.5 h-1.5 rounded-full bg-accent"></div>
                )}
              </a>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
