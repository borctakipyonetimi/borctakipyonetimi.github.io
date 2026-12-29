import React, { useState, useRef, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Palette } from "lucide-react";
import { COLOR_THEMES, ColorTheme, getThemeById } from "../utils/themeContext";
import { useLanguage } from "../context/LanguageContext";

const THEME_NAMES_EN: Record<string, string> = {
  indigo: "Indigo",
  blue: "Blue",
  emerald: "Emerald",
  teal: "Teal",
  purple: "Purple",
  amber: "Amber",
  yellow: "Yellow",
  copper: "Copper",
  rose: "Rose",
  coral: "Coral",
  ocean_night: "Ocean Night",
  sunset_gold: "Sunset Gold",
  emerald_mint: "Emerald Mint",
  purple_pink: "Purple Pink",
  copper_slate: "Copper Slate",
  ruby_gold: "Ruby Gold",
};

interface ColorThemeDropdownProps {
  colorTheme: string;
  onChange: (themeId: string) => void;
}

const SwatchDot: React.FC<{ theme: ColorTheme; size?: "sm" | "md" }> = ({ theme, size = "sm" }) => {
  const dim = size === "sm" ? "w-3 h-3" : "w-4.5 h-4.5";
  const bg =
    theme.isDual && theme.secondary
      ? `linear-gradient(135deg, ${theme.primary} 0%, ${theme.primary} 50%, ${theme.secondary} 50%, ${theme.secondary} 100%)`
      : theme.primary;

  return (
    <span
      aria-hidden="true"
      className={`${dim} rounded-full shrink-0 ring-1 ring-black/15 dark:ring-white/25 shadow-xs inline-block`}
      style={{ background: bg }}
    />
  );
};

export const ColorThemeDropdown: React.FC<ColorThemeDropdownProps> = ({ colorTheme, onChange }) => {
  const { language } = useLanguage();
  const isEn = language === "en";
  const getThemeLabel = (theme: ColorTheme) => (isEn ? THEME_NAMES_EN[theme.id] || theme.name : theme.name);
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; right: number }>({ top: 56, right: 12 });
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);

  const normalizedId = colorTheme === "default" ? "indigo" : colorTheme;
  const activeTheme = getThemeById(normalizedId);

  const singleThemes = COLOR_THEMES.filter((t) => !t.isDual);
  const dualThemes = COLOR_THEMES.filter((t) => t.isDual);

  const updatePosition = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const right = Math.max(8, window.innerWidth - rect.right);
    const maxTop = Math.max(8, window.innerHeight - 360);
    setCoords({
      top: Math.min(rect.bottom + 8, maxTop),
      right,
    });
  }, []);

  useEffect(() => {
    if (!open) return;
    updatePosition();

    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target) || panelRef.current?.contains(target)) {
        return;
      }
      setOpen(false);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };

    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("touchstart", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("touchstart", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, updatePosition]);

  const handleSelect = (themeId: string) => {
    onChange(themeId);
    setOpen(false);
  };

  return (
    <div className="relative shrink-0">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        title={isEn ? `Color Theme: ${getThemeLabel(activeTheme)}` : `Canlı Renk Teması: ${activeTheme.name}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        className="flex items-center gap-1.5 pl-2 pr-1.5 py-1.5 bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800 dark:border-white/15 dark:text-white rounded-lg sm:rounded-xl text-[9px] sm:text-[10px] font-black uppercase focus:outline-none cursor-pointer transition active:scale-95 max-w-[92px] sm:max-w-[116px]"
      >
        <SwatchDot theme={activeTheme} size="sm" />
        <span className="truncate">{getThemeLabel(activeTheme)}</span>
        <ChevronDown
          className={`w-3 h-3 shrink-0 text-slate-400 dark:text-white/55 transition-transform duration-200 ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open &&
        createPortal(
          <div
            ref={panelRef}
            role="listbox"
            aria-label={isEn ? "Color Theme Selection" : "Canlı Renk Teması Seçimi"}
            style={{ top: coords.top, right: coords.right }}
            className="fixed z-[9999] w-[280px] sm:w-[308px] max-h-[75vh] overflow-y-auto rounded-2xl bg-white/98 dark:bg-[#0F172A]/98 backdrop-blur-xl border border-slate-200 dark:border-white/15 shadow-2xl shadow-slate-900/25 dark:shadow-black/60 p-3 text-slate-900 dark:text-slate-100"
          >
            <div className="flex items-center gap-2 pb-2 mb-2.5 border-b border-slate-200/80 dark:border-white/10">
              <span
                className="w-6 h-6 rounded-lg flex items-center justify-center text-white shrink-0"
                style={{
                  background:
                    activeTheme.isDual && activeTheme.secondary
                      ? `linear-gradient(135deg, ${activeTheme.primary}, ${activeTheme.secondary})`
                      : activeTheme.primary,
                }}
              >
                <Palette className="w-3.5 h-3.5" />
              </span>
              <div className="min-w-0">
                <p className="text-[11px] font-black tracking-wide uppercase leading-none">
                  {isEn ? "Color Settings" : "Renk Ayarları"}
                </p>
                <p className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold mt-0.5 truncate">
                  {isEn ? "Choose a solid or dual gradient" : "Tek renk veya ikili geçiş seçin"}
                </p>
              </div>
            </div>

            <div className="mb-3">
              <p className="text-[9.5px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-400 px-1 mb-1.5">
                {isEn ? "Solid Colors" : "Tek Renkler"}
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                {singleThemes.map((theme) => {
                  const isActive = activeTheme.id === theme.id;
                  return (
                    <button
                      key={theme.id}
                      type="button"
                      role="option"
                      aria-selected={isActive}
                      onClick={() => handleSelect(theme.id)}
                      className={`flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-xl border text-left transition cursor-pointer active:scale-95 ${
                        isActive
                          ? "bg-slate-100 dark:bg-white/10 border-slate-400 dark:border-white/40 shadow-xs"
                          : "bg-slate-50/70 dark:bg-white/[0.03] border-slate-200/80 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-white/[0.08]"
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <SwatchDot theme={theme} size="md" />
                        <span className="text-[10px] font-black truncate">{getThemeLabel(theme)}</span>
                      </span>
                      {isActive && (
                        <Check
                          className="w-3.5 h-3.5 shrink-0"
                          style={{ color: theme.primary }}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="text-[9.5px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-400 px-1 mb-1.5">
                {isEn ? "Dual Colors" : "İkili Renkler"}
              </p>
              <div className="grid grid-cols-1 gap-1.5">
                {dualThemes.map((theme) => {
                  const isActive = activeTheme.id === theme.id;
                  const gradientBg = `linear-gradient(135deg, ${theme.primary}, ${theme.secondary || theme.accent})`;
                  return (
                    <button
                      key={theme.id}
                      type="button"
                      role="option"
                      aria-selected={isActive}
                      onClick={() => handleSelect(theme.id)}
                      className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl border text-left transition cursor-pointer active:scale-95 ${
                        isActive
                          ? "bg-slate-100 dark:bg-white/10 border-slate-400 dark:border-white/40 shadow-xs"
                          : "bg-slate-50/70 dark:bg-white/[0.03] border-slate-200/80 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-white/[0.08]"
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0 flex-1">
                        <SwatchDot theme={theme} size="md" />
                        <span className="min-w-0 flex-1">
                          <span className="text-[10px] font-black block truncate">{getThemeLabel(theme)}</span>
                          <span
                            className="block h-1.5 w-full rounded-full mt-1 opacity-90"
                            style={{ background: gradientBg }}
                          />
                        </span>
                      </span>
                      {isActive && (
                        <Check
                          className="w-3.5 h-3.5 shrink-0"
                          style={{ color: theme.primary }}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
