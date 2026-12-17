import type { HTMLAttributes, ReactNode } from "react";

export type BadgeVariant = "neutral" | "brand" | "success" | "warning" | "danger";

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  children?: ReactNode;
}

const variantClasses: Record<BadgeVariant, string> = {
  neutral: "bg-surface-2 text-fg-secondary border-line",
  brand: "bg-accent/10 text-accent border-accent/20",
  success: "bg-ok/10 text-ok border-ok/20",
  warning: "bg-warn/10 text-warn border-warn/20",
  danger: "bg-bad/10 text-bad border-bad/20",
};

export function Badge({ variant = "neutral", children, className = "", ...props }: BadgeProps) {
  return (
    <span
      {...props}
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-sm border text-xs font-medium ${variantClasses[variant]} ${className}`}
    >
      {children}
    </span>
  );
}
