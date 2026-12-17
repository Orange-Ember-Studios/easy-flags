import React from "react";
import { createPortal } from "react-dom";
import { Icon } from "./Icon";

interface MobileMenuPortalProps {
  isOpen: boolean;
  onClose: () => void;
  children: React.ReactNode;
}

export function MobileMenuPortal({ isOpen, onClose, children }: MobileMenuPortalProps) {
  if (typeof document === "undefined") return null;

  const bindEscape = (node: HTMLDivElement | null) => {
    if (!node) return;
    node.onkeydown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
  };

  return createPortal(
    <div
      ref={bindEscape}
      role="dialog"
      aria-modal="true"
      aria-hidden={!isOpen}
      className={`fixed inset-0 z-[99999] flex flex-col items-center justify-start pt-20 pb-8 transition-all duration-300 ease-in-out overflow-y-auto ${
        isOpen ? "opacity-100 visible" : "opacity-0 invisible pointer-events-none"
      }`}
      style={{ background: "var(--bg-base)" }}
    >
      {/* Close Button */}
      <button
        onClick={onClose}
        className="absolute top-4 right-4 z-20 w-11 h-11 flex items-center justify-center rounded-md bg-surface-2 border border-line text-fg hover:bg-surface-1 transition-all"
        aria-label="Close menu"
      >
        <Icon name="X" size={20} />
      </button>

      {/* Content */}
      <div className="relative z-10 w-full px-6 sm:px-10">
        {children}
      </div>
    </div>,
    document.body
  );
}
