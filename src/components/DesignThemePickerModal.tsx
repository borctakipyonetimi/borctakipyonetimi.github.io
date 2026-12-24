import React from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { Check, LayoutTemplate, Palette, X } from "lucide-react";
import {
  DESIGN_THEMES,
  LAYOUT_DENSITIES,
  DesignThemeDefinition,
  DesignThemeId,
  LayoutDensityId,
  getDesignThemeById,
} from "../utils/themeEngine";

interface DesignThemeSelectorProps {
  activeTheme: DesignThemeId;
  activeDensity: LayoutDensityId;
  onSelectTheme: (themeId: DesignThemeId) => void;
  onSelectDensity: (densityId: LayoutDensityId) => void;
  compact?: boolean;
}

const ThemeMiniPreview: React.FC<{ theme: DesignThemeDefinition; selected: boolean }> = ({
  theme,
  selected,
}) => {
  const barColor = theme.isDark ? "rgba(255,255,255,0.22)" : "rgba(15,23,42,0.16)";
  const subBarColor = theme.isDark ? "rgba(255,255,255,0.10)" : "rgba(15,23,42,0.08)";
  const titleColor = theme.isDark ? "rgba(255,255,255,0.88)" : "#0f172a";

  return (
    <div
      className="relative w-full h-24 overflow-hidden p-2.5 flex flex-col justify-between transition-transform duration-200"
      style={{
        backgroundColor: theme.canvasBg,
        backgroundImage: theme.previewGradient || "none",
        borderBottom: `1px solid ${theme.borderColor}`,
      }}
    >
      {/* Mini Header Row */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <span
            className="w-2.5 h-2.5 rounded-full shrink-0"
            style={{ backgroundColor: theme.accent }}
          />
          <span
            className="h-1.5 w-10 rounded-full"
            style={{ backgroundColor: titleColor, opacity: 0.72 }}
          />
        </div>
        <span
          className="h-2.5 w-6"
          style={{
            backgroundColor: theme.accent,
            borderRadius: Math.max(3, Math.round(theme.previewRadiusPx * 0.45)),
          }}
        />
      </div>

      {/* Mini Cards Grid */}
      <div className="grid grid-cols-2 gap-1.5 mt-1.5">
        <div
          className="p-1.5 flex flex-col gap-1"
          style={{
            backgroundColor: theme.cardBg,
            border: `1px solid ${theme.borderColor}`,
            borderRadius: Math.max(4, Math.round(theme.previewRadiusPx * 0.65)),
            backdropFilter: theme.isGlass ? "blur(10px)" : undefined,
          }}
        >
          <span className="h-1 w-7 rounded-full" style={{ backgroundColor: barColor }} />
          <span
            className="h-2 w-11 rounded-full"
            style={{ backgroundColor: theme.accent, opacity: 0.85 }}
          />
        </div>
        <div
          className="p-1.5 flex flex-col gap-1"
          style={{
            backgroundColor: theme.elevatedBg,
            border: `1px solid ${theme.borderColor}`,
            borderRadius: Math.max(4, Math.round(theme.previewRadiusPx * 0.65)),
            backdropFilter: theme.isGlass ? "blur(10px)" : undefined,
          }}
        >
          <span className="h-1 w-6 rounded-full" style={{ backgroundColor: barColor }} />
          <span className="h-1.5 w-9 rounded-full" style={{ backgroundColor: subBarColor }} />
        </div>
      </div>

      {selected && (
        <span
          className="absolute top-2 right-2 w-5 h-5 rounded-full flex items-center justify-center shadow-sm"
          style={{ backgroundColor: theme.accent, color: theme.accentInk }}
        >
          <Check className="w-3 h-3 stroke-[3]" />
        </span>
      )}
    </div>
  );
};

export const DesignThemeSelectorPanel: React.FC<DesignThemeSelectorProps> = ({
  activeTheme,
  activeDensity,
  onSelectTheme,
  onSelectDensity,
}) => {
  return (
    <div className="space-y-5">
      {/* 5 Distinct Design Themes */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2 px-0.5">
          <div className="flex items-center gap-2 min-w-0">
            <Palette className="w-4 h-4 shrink-0" style={{ color: "var(--accent-text)" }} />
            <span
              className="text-sm font-bold truncate"
              style={{ color: "var(--text-primary)" }}
            >
              Tema ve Dizayn
            </span>
          </div>
          <span
            className="text-xs font-medium whitespace-nowrap shrink-0"
            style={{ color: "var(--text-muted)" }}
          >
            5 farklı görünüm
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {DESIGN_THEMES.map((theme) => {
            const isSelected = activeTheme === theme.id;
            return (
              <button
                key={theme.id}
                type="button"
                onClick={() => onSelectTheme(theme.id)}
                className="group text-left overflow-hidden transition-all duration-200 cursor-pointer active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2"
                style={{
                  backgroundColor: "var(--surface-elevated)",
                  border: isSelected
                    ? `2px solid ${theme.accent}`
                    : "1px solid var(--border-default)",
                  borderRadius: "var(--radius-card)",
                  boxShadow: isSelected
                    ? `0 10px 24px -10px ${theme.accent}66`
                    : "var(--shadow-card)",
                }}
              >
                <ThemeMiniPreview theme={theme} selected={isSelected} />
                <div className="p-3 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="text-sm font-bold truncate"
                      style={{ color: "var(--text-primary)" }}
                    >
                      {theme.name}
                    </span>
                    <span
                      className="text-[11px] font-medium whitespace-nowrap shrink-0"
                      style={{ color: isSelected ? "var(--accent-text)" : "var(--text-muted)" }}
                    >
                      {theme.radiusLabel} · {theme.styleLabel}
                    </span>
                  </div>
                  <p
                    className="text-xs leading-snug"
                    style={{ color: "var(--text-secondary)", opacity: 0.85 }}
                  >
                    {theme.tagline}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 3 Layout Density Modes */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2 px-0.5">
          <div className="flex items-center gap-2 min-w-0">
            <LayoutTemplate className="w-4 h-4 shrink-0" style={{ color: "var(--accent-text)" }} />
            <span
              className="text-sm font-bold truncate"
              style={{ color: "var(--text-primary)" }}
            >
              Kart Yerleşimi ve Yoğunluk
            </span>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {LAYOUT_DENSITIES.map((density) => {
            const isSelected = activeDensity === density.id;
            return (
              <button
                key={density.id}
                type="button"
                onClick={() => onSelectDensity(density.id)}
                className="min-h-[76px] p-2.5 flex flex-col items-start justify-between gap-2 text-left transition-all duration-200 cursor-pointer active:scale-[0.97]"
                style={{
                  backgroundColor: isSelected ? "var(--accent-soft)" : "var(--surface-elevated)",
                  border: isSelected
                    ? "1.5px solid var(--accent-primary)"
                    : "1px solid var(--border-default)",
                  borderRadius: "var(--radius-button)",
                }}
              >
                <div className="w-full flex flex-col gap-1">
                  {Array.from({ length: density.previewBars }).map((_, idx) => (
                    <span
                      key={idx}
                      className="w-full rounded-full transition-colors"
                      style={{
                        height: density.id === "compact" ? 3 : density.id === "spacious" ? 5 : 4,
                        backgroundColor: isSelected
                          ? "var(--accent-primary)"
                          : "var(--border-strong)",
                        opacity: idx === density.previewBars - 1 ? 0.55 : 0.9,
                      }}
                    />
                  ))}
                </div>
                <div className="w-full flex items-center justify-between gap-1">
                  <span
                    className="text-xs font-bold whitespace-nowrap"
                    style={{
                      color: isSelected ? "var(--accent-text)" : "var(--text-primary)",
                    }}
                  >
                    {density.name}
                  </span>
                  {isSelected && (
                    <Check
                      className="w-3.5 h-3.5 shrink-0"
                      style={{ color: "var(--accent-text)" }}
                    />
                  )}
                </div>
              </button>
            );
          })}
        </div>
        <p className="text-xs px-0.5" style={{ color: "var(--text-muted)" }}>
          {LAYOUT_DENSITIES.find((d) => d.id === activeDensity)?.description}
        </p>
      </div>
    </div>
  );
};

interface SidebarThemeCompactWidgetProps {
  activeTheme: DesignThemeId;
  activeDensity: LayoutDensityId;
  onSelectTheme: (themeId: DesignThemeId) => void;
  onSelectDensity: (densityId: LayoutDensityId) => void;
  onOpenFullPicker: () => void;
}

export const SidebarThemeCompactWidget: React.FC<SidebarThemeCompactWidgetProps> = ({
  activeTheme,
  activeDensity,
  onSelectTheme,
  onSelectDensity,
  onOpenFullPicker,
}) => {
  const current = getDesignThemeById(activeTheme);
  return (
    <div
      className="p-3 space-y-2.5 transition-colors"
      style={{
        backgroundColor: "var(--surface-elevated)",
        border: "1px solid var(--border-default)",
        borderRadius: "var(--radius-card)",
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p
            className="text-[11px] font-bold truncate"
            style={{ color: "var(--text-primary)" }}
          >
            Tasarım: {current.name}
          </p>
          <p className="text-[10px] truncate" style={{ color: "var(--text-muted)" }}>
            {current.radiusLabel} · {LAYOUT_DENSITIES.find((d) => d.id === activeDensity)?.name}
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenFullPicker}
          className="px-2.5 py-1.5 text-[10px] font-bold whitespace-nowrap cursor-pointer transition active:scale-95 shrink-0"
          style={{
            backgroundColor: "var(--accent-soft)",
            color: "var(--accent-text)",
            border: "1px solid var(--border-strong)",
            borderRadius: "var(--radius-button)",
          }}
        >
          Önizle
        </button>
      </div>

      {/* 5 Theme Swatches */}
      <div className="grid grid-cols-5 gap-1.5">
        {DESIGN_THEMES.map((theme) => {
          const isSelected = activeTheme === theme.id;
          return (
            <button
              key={theme.id}
              type="button"
              onClick={() => onSelectTheme(theme.id)}
              title={theme.name}
              className="flex flex-col items-center gap-1 p-1 transition cursor-pointer active:scale-95"
              style={{
                borderRadius: "var(--radius-button)",
                backgroundColor: isSelected ? "var(--accent-soft)" : "transparent",
                border: isSelected
                  ? `1.5px solid ${theme.accent}`
                  : "1px solid transparent",
              }}
            >
              <span
                className="w-7 h-7 flex items-center justify-center relative overflow-hidden"
                style={{
                  backgroundColor: theme.canvasBg,
                  backgroundImage: theme.previewGradient || "none",
                  border: `1.5px solid ${theme.borderColor}`,
                  borderRadius: Math.max(4, Math.round(theme.previewRadiusPx * 0.55)),
                }}
              >
                <span
                  className="w-3 h-3 rounded-full"
                  style={{ backgroundColor: theme.accent }}
                />
                {isSelected && (
                  <span
                    className="absolute inset-0 flex items-center justify-center"
                    style={{ backgroundColor: `${theme.accent}cc`, color: theme.accentInk }}
                  >
                    <Check className="w-3.5 h-3.5 stroke-[3]" />
                  </span>
                )}
              </span>
              <span
                className="text-[9px] font-bold leading-none whitespace-nowrap"
                style={{ color: isSelected ? "var(--accent-text)" : "var(--text-secondary)" }}
              >
                {theme.shortName}
              </span>
            </button>
          );
        })}
      </div>

      {/* 3 Layout Density Segmented Control */}
      <div
        className="grid grid-cols-3 gap-1 p-1"
        style={{
          backgroundColor: "var(--surface-muted)",
          border: "1px solid var(--border-default)",
          borderRadius: "var(--radius-button)",
        }}
      >
        {LAYOUT_DENSITIES.map((d) => {
          const active = activeDensity === d.id;
          return (
            <button
              key={d.id}
              type="button"
              onClick={() => onSelectDensity(d.id)}
              className="py-1.5 text-[10px] font-bold transition cursor-pointer whitespace-nowrap"
              style={{
                borderRadius: "calc(var(--radius-button) - 2px)",
                backgroundColor: active ? "var(--accent-primary)" : "transparent",
                color: active ? "var(--accent-ink)" : "var(--text-secondary)",
              }}
            >
              {d.name}
            </button>
          );
        })}
      </div>
    </div>
  );
};

interface DesignThemePickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeTheme: DesignThemeId;
  activeDensity: LayoutDensityId;
  onSelectTheme: (themeId: DesignThemeId) => void;
  onSelectDensity: (densityId: LayoutDensityId) => void;
}

export const DesignThemePickerModal: React.FC<DesignThemePickerModalProps> = ({
  isOpen,
  onClose,
  activeTheme,
  activeDensity,
  onSelectTheme,
  onSelectDensity,
}) => {
  if (typeof document === "undefined") return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-[10020] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/65 backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.div
            initial={{ y: 36, opacity: 0, scale: 0.98 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 28, opacity: 0, scale: 0.98 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-xl max-h-[88dvh] flex flex-col overflow-hidden"
            style={{
              backgroundColor: "var(--surface-card)",
              border: "1px solid var(--border-strong)",
              borderRadius: "var(--radius-panel)",
              boxShadow: "var(--shadow-elevated)",
              color: "var(--text-primary)",
            }}
          >
            {/* Modal Header */}
            <div
              className="px-5 py-4 flex items-center justify-between gap-3 shrink-0"
              style={{
                borderBottom: "1px solid var(--border-default)",
                backgroundColor: "var(--surface-header)",
              }}
            >
              <div className="min-w-0">
                <h2
                  className="text-base font-bold leading-tight truncate"
                  style={{ color: "var(--text-primary)" }}
                >
                  Görünüm ve Tasarım Stili
                </h2>
                <p
                  className="text-xs mt-0.5 truncate"
                  style={{ color: "var(--text-muted)" }}
                >
                  Seçiminiz hesabınıza kaydedilir ve tüm ekranlara uygulanır
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Kapat"
                className="w-10 h-10 flex items-center justify-center cursor-pointer transition active:scale-95 shrink-0"
                style={{
                  backgroundColor: "var(--surface-elevated)",
                  border: "1px solid var(--border-default)",
                  borderRadius: "var(--radius-button)",
                  color: "var(--text-primary)",
                }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 overscroll-contain">
              <DesignThemeSelectorPanel
                activeTheme={activeTheme}
                activeDensity={activeDensity}
                onSelectTheme={onSelectTheme}
                onSelectDensity={onSelectDensity}
              />
            </div>

            {/* Footer Action */}
            <div
              className="px-5 py-3.5 shrink-0 flex items-center justify-end"
              style={{
                borderTop: "1px solid var(--border-default)",
                backgroundColor: "var(--surface-header)",
                paddingBottom: "max(0.875rem, env(safe-area-inset-bottom, 0px))",
              }}
            >
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-6 text-sm font-bold transition cursor-pointer active:scale-[0.98]"
                style={{
                  backgroundColor: "var(--accent-primary)",
                  color: "var(--accent-ink)",
                  borderRadius: "var(--radius-button)",
                }}
              >
                Tamam
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
};
