import type { ReactNode } from "react";
import { useTranslate } from "@/infrastructure/i18n/context";
import type { AvailableLanguages } from "@/infrastructure/i18n/locales";
import { Icon } from "../shared/Icon";

export interface ModalProps {
  id?: string;
  isOpen: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  initialLocale?: AvailableLanguages;
  size?: "sm" | "md" | "lg";
}

const sizeClasses = {
  sm: "max-w-sm",
  md: "max-w-lg",
  lg: "max-w-2xl",
};

export function Modal({
  id,
  isOpen,
  onClose,
  title,
  description,
  children,
  initialLocale,
  size = "md",
}: ModalProps) {
  const t = useTranslate(initialLocale);
  if (!isOpen) return null;

  return (
    <div
      id={id}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-[9999] flex items-end sm:items-center justify-center sm:p-6 overflow-x-hidden overflow-y-auto"
      onKeyDown={(e) => {
        if (e.key === "Escape") onClose();
      }}
    >
      <div
        className="fixed inset-0 bg-black/70"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className={`relative bg-surface-1 border border-line rounded-t-xl sm:rounded-xl shadow-2xl w-full ${sizeClasses[size]} max-h-[90vh] overflow-hidden flex flex-col animate-in slide-in-from-bottom sm:zoom-in-95 duration-300`}>
        <div className="px-5 sm:px-6 pt-5 pb-4 border-b border-line flex justify-between items-start gap-4 shrink-0">
          <div>
            <h2 className="text-lg sm:text-xl font-semibold text-fg tracking-tight">
              {title}
            </h2>
            {description && (
              <p className="text-sm text-fg-secondary mt-1">{description}</p>
            )}
          </div>
          <button
            onClick={onClose}
            className="w-11 h-11 -mt-1 -mr-2 flex items-center justify-center rounded-md text-fg-muted hover:text-fg hover:bg-surface-2 transition-colors"
            aria-label={t("common.close")}
          >
            <Icon name="X" size={20} />
          </button>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto">
          {children}
        </div>
      </div>
    </div>
  );
}
