import React from "react";
import { Icon } from "../shared/Icon";

interface BillingSelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  loading?: boolean;
  placeholder?: string;
  options: { value: string; label: string; flag?: string }[];
}

export const BillingSelect: React.FC<BillingSelectProps> = ({ 
  label, 
  loading, 
  options, 
  className = "", 
  ...props 
}) => {
  return (
    <div>
      <label className="block text-[10px] font-bold text-fg-muted uppercase tracking-widest mb-3 px-1">
        {label}
      </label>
      <div className="relative">
        <select
          {...props}
          className={`w-full px-5 py-3.5 bg-surface-2 border border-line rounded-2xl text-fg focus:outline-none focus:border-cyan-500/50 focus:ring-4 focus:ring-cyan-500/10 transition-all shadow-inner appearance-none cursor-pointer disabled:opacity-50 ${className}`}
        >
          {props.placeholder && <option value="">{props.placeholder}</option>}
          {options.map((opt) => (
            <option key={opt.value} value={opt.value} className="bg-surface-1 text-fg">
              {opt.flag} {opt.label}
            </option>
          ))}
        </select>
        <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-fg-muted">
          {loading ? (
            <div className="w-4 h-4 border-2 border-cyan-500/20 border-t-cyan-500 rounded-full animate-spin"></div>
          ) : (
            <Icon name="ChevronDown" size={16} />
          )}
        </div>
      </div>
    </div>
  );
};
