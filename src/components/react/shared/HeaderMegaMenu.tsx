import React, { useState, useRef, useEffect } from "react";
import { Icon } from "./Icon";

interface MegaMenuItem {
  href: string;
  label: string;
  icon: "Layers" | "Activity" | "CreditCard" | "AlertCircle" | "Book" | "Code" | "Rocket";
}

interface MegaMenuGroup {
  title: string;
  items: MegaMenuItem[];
}

interface HeaderMegaMenuProps {
  groups: MegaMenuGroup[];
  currentPath: string;
  user?: { username: string } | null;
}

export default function HeaderMegaMenu({
  groups,
  currentPath,
  user,
}: HeaderMegaMenuProps) {
  const [openGroup, setOpenGroup] = useState<number | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setOpenGroup(null);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleGroupClick = (index: number) => {
    setOpenGroup(openGroup === index ? null : index);
  };

  const handleLinkClick = () => {
    setOpenGroup(null);
  };

  const isActive = (href: string) => {
    return currentPath.startsWith(href);
  };

  return (
    <div ref={menuRef} className="relative flex items-center gap-1">
      {groups.map((group, index) => (
        <div key={index} className="relative">
          <button
            onClick={() => handleGroupClick(index)}
            className={`flex items-center gap-1.5 px-3 py-2 text-xs font-black uppercase tracking-[0.2em] transition-all duration-300 hover:text-cyan-400 ${
              openGroup === index
                ? "text-cyan-400"
                : user
                ? "text-fg-secondary"
                : "text-cyan-100"
            }`}
          >
            {group.title}
            <Icon
              name="ChevronDown"
              size={12}
              className={`transition-transform duration-300 ${
                openGroup === index ? "rotate-180" : ""
              }`}
            />
          </button>

          <div
            className={`absolute top-full left-1/2 -translate-x-1/2 mt-3 w-72 bg-surface-1/95 backdrop-blur-xl border border-line rounded-2xl shadow-2xl shadow-accent/10 overflow-hidden transition-all duration-300 ${
              openGroup === index
                ? "opacity-100 visible translate-y-0"
                : "opacity-0 invisible -translate-y-2"
            }`}
          >
            <div className="p-2">
              {group.items.map((item, itemIndex) => (
                <a
                  key={itemIndex}
                  href={item.href}
                  onClick={handleLinkClick}
                  className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 group ${
                    isActive(item.href)
                      ? "bg-accent/10 text-accent"
                      : "text-fg-secondary hover:bg-surface-2 hover:text-fg"
                  }`}
                >
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all duration-200 ${
                      isActive(item.href)
                        ? "bg-cyan-500/20 text-cyan-400"
                        : "bg-surface-2 text-fg-muted group-hover:bg-surface-2 group-hover:text-cyan-400"
                    }`}
                  >
                    <Icon name={item.icon} size={16} />
                  </div>
                  <span className="text-sm font-medium">{item.label}</span>
                </a>
              ))}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};