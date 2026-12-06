import React, { useState, useEffect, useRef, useCallback } from 'react';
import { X, Palette } from 'lucide-react';

const PRESET_HEX_COLORS = [
  '3b82f6', '2563eb', '65a30d', '16a34a', '10b981', '06b6d4', '8b5cf6', 'd946ef',
  'e11d48', 'ef4444', 'f97316', 'eab308', '64748b', '334155',
];

/**
 * Normalizes any hex color string into strictly a 6-digit hex string without '#'.
 * Returns '' if invalid or empty.
 */
export function normalizeHex6(rawVal) {
  if (rawVal === undefined || rawVal === null) return '';
  const cleaned = String(rawVal).trim().replace(/^#+/, '');
  if (!cleaned) return '';
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    return cleaned
      .split('')
      .map((ch) => ch + ch)
      .join('')
      .toLowerCase();
  }
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return cleaned.toLowerCase();
  }
  return '';
}

function clamp(num, min, max) {
  return Math.min(max, Math.max(min, num));
}

function hsvToRgb(h, s, v) {
  const hue = ((Number(h) || 0) % 360 + 360) % 360;
  const sat = clamp(Number(s) || 0, 0, 100) / 100;
  const val = clamp(Number(v) || 0, 0, 100) / 100;

  const c = val * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = val - c;

  let r1 = 0;
  let g1 = 0;
  let b1 = 0;

  if (hue < 60) [r1, g1, b1] = [c, x, 0];
  else if (hue < 120) [r1, g1, b1] = [x, c, 0];
  else if (hue < 180) [r1, g1, b1] = [0, c, x];
  else if (hue < 240) [r1, g1, b1] = [0, x, c];
  else if (hue < 300) [r1, g1, b1] = [x, 0, c];
  else [r1, g1, b1] = [c, 0, x];

  return {
    r: Math.round((r1 + m) * 255),
    g: Math.round((g1 + m) * 255),
    b: Math.round((b1 + m) * 255),
  };
}

function rgbToHsv(r, g, b) {
  const rn = clamp(Number(r) || 0, 0, 255) / 255;
  const gn = clamp(Number(g) || 0, 0, 255) / 255;
  const bn = clamp(Number(b) || 0, 0, 255) / 255;

  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;

  let h = 0;
  if (d !== 0) {
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h = Math.round(h * 60);
    if (h < 0) h += 360;
  }

  const s = max === 0 ? 0 : Math.round((d / max) * 100);
  const v = Math.round(max * 100);
  return { h, s, v };
}

function hex6ToRgb(hex6) {
  const clean = normalizeHex6(hex6) || '3b82f6';
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

function rgbToHex6(r, g, b) {
  const toHex = (n) => clamp(Math.round(Number(n) || 0), 0, 255).toString(16).padStart(2, '0');
  return `${toHex(r)}${toHex(g)}${toHex(b)}`;
}

/**
 * Interactive HSV + RGB + HEX Color Picker matching screenshot design.
 * Always emits a 6-digit hex value WITHOUT '#' (or '' when cleared).
 */
export default function HexColorPicker({
  value = '',
  onChange,
  defaultPreviewHex = '3b82f6',
}) {
  const normalizedValue = normalizeHex6(value);
  const displayHex = normalizedValue || defaultPreviewHex;

  const [isOpen, setIsOpen] = useState(false);
  const [hsv, setHsv] = useState(() => {
    const rgb = hex6ToRgb(displayHex);
    return rgbToHsv(rgb.r, rgb.g, rgb.b);
  });
  const [hexDraft, setHexDraft] = useState(`#${displayHex.toUpperCase()}`);

  const containerRef = useRef(null);
  const svAreaRef = useRef(null);
  const hueBarRef = useRef(null);

  // Sync internal HSV and HEX input when external prop changes while closed
  useEffect(() => {
    if (!isOpen) {
      const rgb = hex6ToRgb(displayHex);
      setHsv(rgbToHsv(rgb.r, rgb.g, rgb.b));
      setHexDraft(normalizedValue ? `#${normalizedValue}` : '');
    }
  }, [displayHex, normalizedValue, isOpen]);

  // Close popover on outside click
  useEffect(() => {
    if (!isOpen) return;
    const handleOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [isOpen]);

  const currentRgb = hsvToRgb(hsv.h, hsv.s, hsv.v);
  const activeHex6 = normalizedValue || (isOpen ? rgbToHex6(currentRgb.r, currentRgb.g, currentRgb.b) : '');
  const hueSolidHex = rgbToHex6(...Object.values(hsvToRgb(hsv.h, 100, 100)));

  const commitHsv = useCallback(
    (nextHsv) => {
      setHsv(nextHsv);
      const rgb = hsvToRgb(nextHsv.h, nextHsv.s, nextHsv.v);
      const nextHex = rgbToHex6(rgb.r, rgb.g, rgb.b);
      setHexDraft(`#${nextHex}`);
      if (onChange) onChange(nextHex);
    },
    [onChange]
  );

  const handleSvDrag = (downEvent) => {
    downEvent.preventDefault();
    const targetEl = downEvent.currentTarget;
    const applyPoint = (clientX, clientY) => {
      if (!targetEl) return;
      const rect = targetEl.getBoundingClientRect();
      const s = Math.round(clamp(((clientX - rect.left) / rect.width) * 100, 0, 100));
      const v = Math.round(clamp((1 - (clientY - rect.top) / rect.height) * 100, 0, 100));
      commitHsv({ ...hsv, s, v });
    };
    applyPoint(downEvent.clientX, downEvent.clientY);

    const handleMove = (moveEvent) => applyPoint(moveEvent.clientX, moveEvent.clientY);
    const handleUp = () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
    };
    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
  };

  const handleHueDrag = (downEvent) => {
    downEvent.preventDefault();
    const targetEl = downEvent.currentTarget;
    const applyPoint = (clientY) => {
      if (!targetEl) return;
      const rect = targetEl.getBoundingClientRect();
      const h = Math.round(clamp(((clientY - rect.top) / rect.height) * 360, 0, 359));
      commitHsv({ ...hsv, h });
    };
    applyPoint(downEvent.clientY);

    const handleMove = (moveEvent) => applyPoint(moveEvent.clientY);
    const handleUp = () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
    };
    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
  };

  const handleHexInputChange = (raw) => {
    setHexDraft(raw);
    const cleaned = raw.trim().replace(/^#+/, '');
    if (cleaned === '') {
      if (onChange) onChange('');
      return;
    }
    if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
      const hex6 = cleaned.toLowerCase();
      const rgb = hex6ToRgb(hex6);
      setHsv(rgbToHsv(rgb.r, rgb.g, rgb.b));
      if (onChange) onChange(hex6);
    }
  };

  const handleRgbChange = (channel, rawVal) => {
    const num = clamp(parseInt(rawVal || '0', 10) || 0, 0, 255);
    const nextRgb = { ...currentRgb, [channel]: num };
    const nextHex = rgbToHex6(nextRgb.r, nextRgb.g, nextRgb.b);
    setHsv(rgbToHsv(nextRgb.r, nextRgb.g, nextRgb.b));
    setHexDraft(`#${nextHex}`);
    if (onChange) onChange(nextHex);
  };

  const handlePresetClick = (hex6) => {
    const rgb = hex6ToRgb(hex6);
    setHsv(rgbToHsv(rgb.r, rgb.g, rgb.b));
    setHexDraft(`#${hex6}`);
    if (onChange) onChange(hex6);
  };

  const handleClear = (e) => {
    e.stopPropagation();
    setHexDraft('');
    if (onChange) onChange('');
  };

  const handleOpenPicker = () => {
    if (!normalizedValue) {
      // Seed draft preview on open if unset, without committing until user picks or edits
      setHexDraft(`#${defaultPreviewHex}`);
    } else {
      setHexDraft(`#${normalizedValue}`);
    }
    setIsOpen((prev) => !prev);
  };

  return (
    <div ref={containerRef} className="relative">
      {/* Compact Trigger Row matching screenshot */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={handleOpenPicker}
          title="Select report color"
          className="w-9 h-9 rounded-xl border-2 border-white shadow-sm ring-1 ring-slate-300 shrink-0 cursor-pointer transition-transform active:scale-95 flex items-center justify-center"
          style={{
            backgroundColor: normalizedValue ? `#${normalizedValue}` : '#f8fafc',
          }}
        >
          {!normalizedValue && <Palette className="w-4 h-4 text-slate-400" />}
        </button>

        <div className="relative flex-1">
          <input
            type="text"
            value={hexDraft}
            onFocus={() => setIsOpen(true)}
            onChange={(e) => handleHexInputChange(e.target.value)}
            placeholder="None (Default) • e.g. #3b82f6"
            className="w-full pl-3 pr-16 py-2 text-xs font-mono font-semibold text-slate-800 bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all"
          />
          <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
            {normalizedValue && (
              <button
                type="button"
                onClick={handleClear}
                title="Clear selected color"
                className="p-1 text-slate-400 hover:text-rose-600 rounded-md transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={handleOpenPicker}
              className="px-2 py-0.5 text-[10px] font-bold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md cursor-pointer transition-colors"
            >
              Pick
            </button>
          </div>
        </div>
      </div>

      {/* Floating HSV Color Picker Popover */}
      {isOpen && (
        <div className="absolute left-0 bottom-full mb-2 z-50 w-64 bg-white rounded-2xl border border-slate-200 shadow-2xl p-3 space-y-2.5 animate-in fade-in duration-150">
          {/* Top Gradient Area + Vertical Rainbow Hue Slider */}
          <div className="flex gap-2.5 h-40">
            {/* Saturation / Value Square */}
            <div
              ref={svAreaRef}
              onPointerDown={handleSvDrag}
              className="relative flex-1 rounded-xl overflow-hidden cursor-crosshair select-none touch-none border border-slate-200"
              style={{ backgroundColor: `#${hueSolidHex}` }}
            >
              <div
                className="absolute inset-0"
                style={{ background: 'linear-gradient(to right, #ffffff, rgba(255,255,255,0))' }}
              />
              <div
                className="absolute inset-0"
                style={{ background: 'linear-gradient(to top, #000000, rgba(0,0,0,0))' }}
              />
              <div
                className="absolute w-3.5 h-3.5 rounded-full border-2 border-white shadow-md -translate-x-1/2 -translate-y-1/2 pointer-events-none"
                style={{
                  left: `${hsv.s}%`,
                  top: `${100 - hsv.v}%`,
                  backgroundColor: `#${activeHex6 || defaultPreviewHex}`,
                }}
              />
            </div>

            {/* Vertical Hue Slider */}
            <div
              ref={hueBarRef}
              onPointerDown={handleHueDrag}
              className="relative w-3.5 rounded-full cursor-ns-resize select-none touch-none border border-slate-200"
              style={{
                background:
                  'linear-gradient(to bottom, #ff0000 0%, #ffff00 17%, #00ff00 33%, #00ffff 50%, #0000ff 67%, #ff00ff 83%, #ff0000 100%)',
              }}
            >
              <div
                className="absolute left-1/2 -translate-x-1/2 -translate-y-1/2 w-4.5 h-2 rounded-sm bg-white border border-slate-400 shadow-xs pointer-events-none"
                style={{ top: `${(hsv.h / 360) * 100}%` }}
              />
            </div>
          </div>

          {/* HEX + R / G / B Inputs */}
          <div className="grid grid-cols-4 gap-1.5 text-[10px]">
            <div>
              <label className="block text-[9px] font-bold text-slate-400 uppercase mb-0.5">
                HEX
              </label>
              <input
                type="text"
                value={hexDraft || `#${activeHex6 || defaultPreviewHex}`}
                onChange={(e) => handleHexInputChange(e.target.value)}
                className="w-full px-1.5 py-1 text-[10px] font-mono font-bold text-slate-800 bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block text-[9px] font-bold text-slate-400 uppercase mb-0.5">
                R
              </label>
              <input
                type="number"
                min={0}
                max={255}
                value={currentRgb.r}
                onChange={(e) => handleRgbChange('r', e.target.value)}
                className="w-full px-1.5 py-1 text-[10px] font-mono font-bold text-slate-800 bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block text-[9px] font-bold text-slate-400 uppercase mb-0.5">
                G
              </label>
              <input
                type="number"
                min={0}
                max={255}
                value={currentRgb.g}
                onChange={(e) => handleRgbChange('g', e.target.value)}
                className="w-full px-1.5 py-1 text-[10px] font-mono font-bold text-slate-800 bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block text-[9px] font-bold text-slate-400 uppercase mb-0.5">
                B
              </label>
              <input
                type="number"
                min={0}
                max={255}
                value={currentRgb.b}
                onChange={(e) => handleRgbChange('b', e.target.value)}
                className="w-full px-1.5 py-1 text-[10px] font-mono font-bold text-slate-800 bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>

          {/* Preset Color Swatches */}
          <div className="grid grid-cols-8 gap-1.5 pt-0.5">
            {PRESET_HEX_COLORS.map((hex6) => {
              const isSelected = normalizedValue === hex6;
              return (
                <button
                  key={hex6}
                  type="button"
                  onClick={() => handlePresetClick(hex6)}
                  title={`#${hex6}`}
                  className={`w-5 h-5 rounded-md cursor-pointer transition-transform hover:scale-110 ${
                    isSelected ? 'ring-2 ring-offset-1 ring-blue-600' : 'border border-black/10'
                  }`}
                  style={{ backgroundColor: `#${hex6}` }}
                />
              );
            })}
          </div>

          {/* Footer: Clear + Done */}
          <div className="flex items-center justify-between pt-1 border-t border-slate-100">
            <button
              type="button"
              onClick={handleClear}
              className="text-[11px] font-semibold text-slate-500 hover:text-rose-600 cursor-pointer"
            >
              Clear
            </button>
            <button
              type="button"
              onClick={() => {
                if (!normalizedValue && onChange) {
                  onChange(rgbToHex6(currentRgb.r, currentRgb.g, currentRgb.b));
                }
                setIsOpen(false);
              }}
              className="px-3 py-1 bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold rounded-lg shadow-2xs cursor-pointer transition-colors"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
