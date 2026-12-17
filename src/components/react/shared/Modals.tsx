import { useState } from "react";
import { useTranslate } from "@/infrastructure/i18n/context";
import type { AvailableLanguages } from "@/infrastructure/i18n/locales";
import { Icon } from "./Icon";

interface ModalsProps {
  initialLocale?: AvailableLanguages;
}

export default function Modals({ initialLocale }: ModalsProps) {
  const t = useTranslate(initialLocale);
  const [activeModal, setActiveModal] = useState<string | null>(null);

  const closeModal = () => setActiveModal(null);

  return (
    <>
      {/* Create Environment Modal */}
      <Modal
        id="create-environment-modal"
        isOpen={activeModal === "environment"}
        onClose={closeModal}
        title={t('environments.createTitle')}
        initialLocale={initialLocale}
      >
        <form className="space-y-6">
          <div>
            <label className="block text-xs font-medium text-fg-secondary mb-1.5">
              {t('environments.nameLabel')}
            </label>
            <input
              type="text"
              className="w-full h-[52px] bg-surface-2 border border-line rounded-md px-4 text-fg text-sm placeholder:text-fg-muted focus:border-accent transition-colors"
              placeholder={t('environments.namePlaceholder')}
            />
          </div>
          <div className="flex gap-3 justify-end pt-2">
            <button
              type="button"
              onClick={closeModal}
              className="btn-secondary flex-1"
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              className="btn-primary flex-1"
            >
              {t('common.create')}
            </button>
          </div>
        </form>
      </Modal>

      {/* Create Feature Modal */}
      <Modal
        id="create-feature-modal"
        isOpen={activeModal === "feature"}
        onClose={closeModal}
        title={t('features.createTitle')}
        initialLocale={initialLocale}
      >
        <form className="space-y-6">
          <div>
            <label className="block text-xs font-medium text-fg-secondary mb-1.5">
              {t('features.keyLabel')}
            </label>
            <input
              type="text"
              className="w-full h-[52px] bg-surface-2 border border-line rounded-md px-4 text-fg text-sm font-mono placeholder:text-fg-muted focus:border-accent transition-colors"
              placeholder={t('features.keyPlaceholder')}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-fg-secondary mb-1.5">
              {t('features.descLabel')}
            </label>
            <textarea
              className="w-full bg-surface-2 border border-line rounded-md px-4 py-3 text-fg text-sm placeholder:text-fg-muted focus:border-accent transition-colors h-32 resize-none leading-relaxed"
              placeholder={t('features.descPlaceholder')}
            />
          </div>
          <div className="flex gap-3 justify-end pt-2">
            <button
              type="button"
              onClick={closeModal}
              className="btn-secondary flex-1"
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              className="btn-primary flex-1"
            >
              {t('common.create')}
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}

export function Modal({
  id,
  isOpen,
  onClose,
  title,
  children,
  initialLocale,
}: {
  id: string;
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  initialLocale?: AvailableLanguages;
}) {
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

      <div className="relative bg-surface-1 border border-line rounded-t-xl sm:rounded-xl shadow-2xl max-w-lg w-full max-h-[90vh] overflow-hidden flex flex-col animate-in slide-in-from-bottom sm:zoom-in-95 duration-300">
        <div className="px-5 sm:px-6 pt-5 pb-4 border-b border-line flex justify-between items-start gap-4 shrink-0">
          <h2 className="text-lg sm:text-xl font-semibold text-fg tracking-tight">
            {title}
          </h2>
          <button
            onClick={onClose}
            className="w-11 h-11 -mt-1 -mr-2 flex items-center justify-center rounded-md text-fg-muted hover:text-fg hover:bg-surface-2 transition-colors"
            aria-label={t('common.close')}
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
