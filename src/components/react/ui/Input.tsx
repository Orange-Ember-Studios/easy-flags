import type { InputHTMLAttributes, ReactNode } from "react";

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
  leading?: ReactNode;
  trailing?: ReactNode;
}

export function Input({
  label,
  error,
  hint,
  leading,
  trailing,
  id,
  className = "",
  ...props
}: InputProps) {
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;

  return (
    <div className="w-full">
      {label && (
        <label htmlFor={id} className="block text-xs font-medium text-fg-secondary mb-1.5">
          {label}
        </label>
      )}
      <div className="relative">
        {leading && (
          <span className="absolute left-3 top-0 h-[52px] flex items-center text-fg-muted pointer-events-none">
            {leading}
          </span>
        )}
        <input
          {...props}
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={`w-full h-[52px] bg-surface-2 border rounded-md px-4 text-fg text-sm placeholder:text-fg-muted transition-colors ${
            error ? "border-bad" : "border-line focus:border-accent"
          } ${leading ? "pl-10" : ""} ${trailing ? "pr-12" : ""} ${className}`}
        />
        {trailing && (
          <span className="absolute right-0 top-0 h-[52px] flex items-center">{trailing}</span>
        )}
      </div>
      {error ? (
        <p id={`${id}-error`} className="text-xs text-bad mt-1">{error}</p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-xs text-fg-muted mt-1">{hint}</p>
      ) : null}
    </div>
  );
}
