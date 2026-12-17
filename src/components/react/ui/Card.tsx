import type { HTMLAttributes, ReactNode } from "react";

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children?: ReactNode;
  interactive?: boolean;
  highlighted?: boolean;
}

export function Card({
  children,
  interactive = false,
  highlighted = false,
  className = "",
  ...props
}: CardProps) {
  return (
    <div
      {...props}
      className={`rounded-lg bg-surface-1 border p-5 transition-colors ${
        highlighted ? "border-accent/40" : "border-line"
      } ${interactive ? "hover:border-accent/40 cursor-pointer" : ""} ${className}`}
    >
      {children}
    </div>
  );
}
