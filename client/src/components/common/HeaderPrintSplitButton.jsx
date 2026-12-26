import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, FileText, FileCheck } from 'lucide-react';

const COLOR_STYLES = {
  teal: {
    main: 'bg-teal-600 hover:bg-teal-700 active:scale-[0.98] text-white',
    arrow: 'bg-teal-700 hover:bg-teal-800 text-white border-l border-teal-500/50',
    menuBorder: 'border-teal-200',
    menuHeaderText: 'text-teal-800',
    menuHeaderTag: 'text-teal-600',
    optionHover: 'hover:bg-teal-50 hover:text-teal-900',
    defaultBadge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    iconBox: 'bg-teal-50 border-teal-200 text-teal-600',
  },
  amber: {
    main: 'bg-amber-500 hover:bg-amber-600 active:scale-[0.98] text-white',
    arrow: 'bg-amber-600 hover:bg-amber-700 text-white border-l border-amber-400/60',
    menuBorder: 'border-amber-200',
    menuHeaderText: 'text-amber-900',
    menuHeaderTag: 'text-amber-700',
    optionHover: 'hover:bg-amber-50 hover:text-amber-950',
    defaultBadge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    iconBox: 'bg-amber-50 border-amber-200 text-amber-600',
  },
  tealSoft: {
    main: 'bg-teal-50/80 hover:bg-teal-100/90 active:bg-teal-200/90 text-teal-800 border border-teal-200/90',
    arrow: 'bg-teal-100/90 hover:bg-teal-200 text-teal-800 border-y border-r border-teal-200/90',
    menuBorder: 'border-teal-200',
    menuHeaderText: 'text-teal-800',
    menuHeaderTag: 'text-teal-600',
    optionHover: 'hover:bg-teal-50 hover:text-teal-900',
    defaultBadge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    iconBox: 'bg-teal-50 border-teal-200 text-teal-600',
  },
  amberSoft: {
    main: 'bg-amber-50/80 hover:bg-amber-100/90 active:bg-amber-200/90 text-amber-800 border border-amber-200/90',
    arrow: 'bg-amber-100/90 hover:bg-amber-200 text-amber-900 border-y border-r border-amber-200/90',
    menuBorder: 'border-amber-200',
    menuHeaderText: 'text-amber-900',
    menuHeaderTag: 'text-amber-700',
    optionHover: 'hover:bg-amber-50 hover:text-amber-950',
    defaultBadge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    iconBox: 'bg-amber-50 border-amber-200 text-amber-600',
  },
};

/**
 * Split button with dropdown arrow letting the user open a Report or Bill PDF
 * immediately Without Header (default, addHeader=false) or pick With Header (addHeader=true).
 */
export default function HeaderPrintSplitButton({
  label,
  icon: Icon = FileText,
  modeTitle = 'PRINT MODE',
  color = 'teal',
  size = 'md', // 'md' | 'sm' | 'xs' | 'icon'
  align = 'right', // 'left' | 'right'
  title = '',
  className = '',
  onSelect,
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);
  const styles = COLOR_STYLES[color] || COLOR_STYLES.teal;

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const sizeClasses =
    size === 'icon'
      ? { wrap: 'rounded-lg shadow-2xs', main: 'p-1.5 text-[11px]', arrow: 'px-1', icon: 'w-3.5 h-3.5', chevron: 'w-3 h-3' }
      : size === 'xs'
      ? { wrap: 'rounded-xl shadow-2xs', main: 'py-2 px-2.5 text-[11px] font-bold', arrow: 'px-1.5', icon: 'w-3.5 h-3.5', chevron: 'w-3 h-3' }
      : size === 'sm'
      ? { wrap: 'rounded-lg shadow-2xs', main: 'py-1 px-2 text-[11px] font-bold', arrow: 'px-1.5', icon: 'w-3 h-3', chevron: 'w-3 h-3' }
      : { wrap: 'rounded-xl shadow-xs h-full', main: 'py-2.5 px-3 text-xs font-bold', arrow: 'px-2.5', icon: 'w-3.5 h-3.5', chevron: 'w-3.5 h-3.5' };

  const handleOpenMode = (withHeader, e) => {
    if (e) e.stopPropagation();
    setOpen(false);
    if (onSelect) onSelect(Boolean(withHeader));
  };

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <div className={`flex overflow-hidden ${sizeClasses.wrap}`}>
        <button
          type="button"
          onClick={(e) => handleOpenMode(false, e)}
          className={`flex-1 flex items-center justify-center gap-1.5 transition-all cursor-pointer truncate outline-none focus:outline-none select-none [-webkit-tap-highlight-color:transparent] ${sizeClasses.main} ${styles.main}`}
          title={title || `${label} (Without Header - Default)`}
        >
          <Icon className={`${sizeClasses.icon} shrink-0`} />
          {label && <span className="truncate">{label}</span>}
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setOpen((prev) => !prev);
          }}
          className={`flex items-center justify-center cursor-pointer transition-colors outline-none focus:outline-none select-none [-webkit-tap-highlight-color:transparent] ${sizeClasses.arrow} ${styles.arrow}`}
          title={`Select ${label || 'Print'} Header Mode`}
          aria-expanded={open}
        >
          <ChevronDown className={`${sizeClasses.chevron} transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
        </button>
      </div>

      {open && (
        <div
          onClick={(e) => e.stopPropagation()}
          className={`absolute ${align === 'left' ? 'left-0' : 'right-0'} top-full mt-1.5 w-60 bg-white border ${styles.menuBorder} rounded-2xl shadow-xl z-40 p-2 space-y-1 animate-in fade-in zoom-in-95 duration-150 text-xs`}
        >
          <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider border-b border-slate-100 flex items-center justify-between">
            <span className={styles.menuHeaderText}>{modeTitle}</span>
            <span className={`font-mono ${styles.menuHeaderTag}`}>ADDHEADER</span>
          </div>

          <button
            type="button"
            onClick={(e) => handleOpenMode(false, e)}
            className={`w-full text-left px-2.5 py-2 text-slate-700 rounded-xl flex items-center justify-between gap-2 font-medium cursor-pointer transition-colors ${styles.optionHover}`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className={`w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 ${styles.iconBox}`}>
                <FileText className="w-3.5 h-3.5" />
              </div>
              <div className="min-w-0">
                <span className="font-bold block text-xs text-slate-900">View Without Header</span>
                <span className="text-[10px] text-slate-400 font-mono">addHeader=false</span>
              </div>
            </div>
            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border shrink-0 ${styles.defaultBadge}`}>
              Default
            </span>
          </button>

          <button
            type="button"
            onClick={(e) => handleOpenMode(true, e)}
            className={`w-full text-left px-2.5 py-2 text-slate-700 rounded-xl flex items-center gap-2.5 font-medium cursor-pointer transition-colors ${styles.optionHover}`}
          >
            <div className={`w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 ${styles.iconBox}`}>
              <FileCheck className="w-3.5 h-3.5" />
            </div>
            <div className="min-w-0">
              <span className="font-bold block text-xs text-slate-900">View With Header</span>
              <span className="text-[10px] text-slate-400 font-mono">addHeader=true</span>
            </div>
          </button>
        </div>
      )}
    </div>
  );
}
