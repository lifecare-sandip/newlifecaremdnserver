import React, { useLayoutEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Sparkles } from 'lucide-react';

/**
 * Floating 0ms qualitative suggestion list rendered in a portal so table/card
 * overflow-hidden containers never clip suggestions.
 */
export default function SmartPromptDropdown({
  isOpen,
  anchorEl,
  suggestions = [],
  highlightedIdx = -1,
  onSelect,
  onHover,
}) {
  const [coords, setCoords] = useState(null);
  const canShow = Boolean(isOpen && anchorEl && Array.isArray(suggestions) && suggestions.length > 0);

  useLayoutEffect(() => {
    if (!canShow) return;

    const updatePosition = () => {
      if (!anchorEl) return;
      const rect = anchorEl.getBoundingClientRect();
      setCoords({
        top: rect.bottom + 4,
        left: rect.left,
        width: Math.max(rect.width, 220),
      });
    };

    updatePosition();
    window.addEventListener('scroll', updatePosition, true);
    window.addEventListener('resize', updatePosition);
    return () => {
      window.removeEventListener('scroll', updatePosition, true);
      window.removeEventListener('resize', updatePosition);
    };
  }, [canShow, anchorEl]);

  if (!canShow || !coords) {
    return null;
  }

  return createPortal(
    <div
      style={{
        position: 'fixed',
        top: `${coords.top}px`,
        left: `${coords.left}px`,
        width: `${coords.width}px`,
        zIndex: 9999,
      }}
      className="bg-white border border-indigo-200 rounded-xl shadow-xl overflow-hidden text-sm ring-1 ring-slate-900/5"
    >
      <div className="px-2.5 py-1 bg-indigo-50/80 border-b border-indigo-100 flex items-center justify-between text-xs font-bold text-indigo-700">
        <span className="inline-flex items-center gap-1">
          <Sparkles className="w-2.5 h-2.5" />
          Smart Suggestions
        </span>
        <span className="text-indigo-500 font-normal">↑↓ Enter</span>
      </div>
      <ul className="max-h-52 overflow-y-auto divide-y divide-slate-100 py-0.5">
        {suggestions.map((phrase, i) => {
          const isActive = i === highlightedIdx;
          return (
            <li key={`${phrase}-${i}`}>
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  onSelect(phrase);
                }}
                onMouseEnter={() => onHover?.(i)}
                className={`w-full text-left px-2.5 py-1.5 text-[13px] font-medium transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-indigo-600 text-white font-semibold'
                    : 'text-slate-700 hover:bg-indigo-50 hover:text-indigo-800'
                }`}
              >
                {phrase}
              </button>
            </li>
          );
        })}
      </ul>
    </div>,
    document.body
  );
}
