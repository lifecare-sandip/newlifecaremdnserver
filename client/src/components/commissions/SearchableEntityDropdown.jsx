import React, { useState, useMemo, useRef, useEffect } from 'react';
import { ChevronDown, Search, X, Check } from 'lucide-react';

/**
 * Compact searchable dropdown designed for 50–200+ referring doctors or agents.
 * Supports instant filtering by name, case count & commission display, and one-click reset.
 */
export default function SearchableEntityDropdown({
  label,
  allLabel = 'All',
  placeholder = 'Search...',
  icon: Icon,
  items = [],
  selectedKey = '',
  onSelect,
  accentColor = 'indigo',
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const wrapperRef = useRef(null);
  const inputRef = useRef(null);

  const selectedItem = useMemo(
    () => items.find((item) => item.key === selectedKey) || null,
    [items, selectedKey]
  );

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        String(item.rateLabel || '').toLowerCase().includes(q)
    );
  }, [items, query]);

  const closeDropdown = () => {
    setOpen(false);
    setQuery('');
  };

  useEffect(() => {
    if (!open) return;
    const handleOutsideClick = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        closeDropdown();
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') closeDropdown();
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEsc);
    const focusTimer = setTimeout(() => inputRef.current?.focus(), 0);
    return () => {
      clearTimeout(focusTimer);
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const isPurple = accentColor === 'purple';
  const activeBorder = isPurple
    ? 'border-purple-400 bg-purple-50/70 text-purple-900 ring-2 ring-purple-500/15'
    : 'border-indigo-400 bg-indigo-50/70 text-indigo-900 ring-2 ring-indigo-500/15';
  const iconTone = isPurple ? 'text-purple-600' : 'text-indigo-600';
  const selectedRowCls = isPurple
    ? 'bg-purple-50 text-purple-900 font-bold'
    : 'bg-indigo-50 text-indigo-900 font-bold';
  const commissionText = isPurple ? 'text-purple-700' : 'text-indigo-700';

  return (
    <div ref={wrapperRef} className="relative min-w-[230px] flex-1 max-w-sm">
      <button
        type="button"
        onClick={() => (open ? closeDropdown() : setOpen(true))}
        className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
          selectedItem
            ? activeBorder
            : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400'
        }`}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <div className="flex items-center gap-2 min-w-0">
          {Icon && <Icon className={`w-4 h-4 shrink-0 ${selectedItem ? iconTone : 'text-slate-400'}`} />}
          <div className="min-w-0 text-left">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block leading-none mb-0.5">
              {label}
            </span>
            <span className="block truncate leading-tight">
              {selectedItem ? (
                <>
                  <span>{selectedItem.label}</span>
                  <span className="ml-1.5 font-mono text-[10px] opacity-80">
                    (₹{selectedItem.commission.toLocaleString('en-IN', { maximumFractionDigits: 0 })})
                  </span>
                </>
              ) : (
                `${allLabel} (${items.length})`
              )}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {selectedItem && (
            <span
              role="button"
              tabIndex={0}
              onClick={(e) => {
                e.stopPropagation();
                onSelect('');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  e.stopPropagation();
                  onSelect('');
                }
              }}
              className="p-0.5 rounded-md hover:bg-white/80 text-slate-500 hover:text-rose-600 cursor-pointer"
              title={`Clear ${label} filter`}
            >
              <X className="w-3.5 h-3.5" />
            </span>
          )}
          <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} />
        </div>
      </button>

      {open && (
        <div className="absolute left-0 right-0 mt-1.5 bg-white border border-slate-200 rounded-2xl shadow-xl z-40 overflow-hidden ring-1 ring-slate-900/5">
          {/* Search Input */}
          <div className="p-2 border-b border-slate-100 bg-slate-50/80">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={placeholder}
                className="w-full pl-8 pr-7 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 font-medium"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <div className="mt-1 px-1 flex items-center justify-between text-[10px] text-slate-500 font-medium">
              <span>
                Showing {filteredItems.length} of {items.length}
              </span>
              <span>Sorted by highest commission</span>
            </div>
          </div>

          {/* Options List */}
          <ul role="listbox" className="max-h-72 overflow-y-auto divide-y divide-slate-100 py-1">
            <li>
              <button
                type="button"
                onClick={() => {
                  onSelect('');
                  closeDropdown();
                }}
                className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between hover:bg-slate-50 cursor-pointer transition-colors ${
                  !selectedKey ? selectedRowCls : 'text-slate-700 font-semibold'
                }`}
              >
                <span className="flex items-center gap-1.5">
                  {!selectedKey && <Check className="w-3.5 h-3.5 shrink-0" />}
                  <span>
                    {allLabel} ({items.length})
                  </span>
                </span>
                <span className="font-mono text-[11px] text-slate-500">Show all</span>
              </button>
            </li>

            {filteredItems.length > 0 ? (
              filteredItems.map((item) => {
                const isSelected = item.key === selectedKey;
                return (
                  <li key={item.key}>
                    <button
                      type="button"
                      onClick={() => {
                        onSelect(isSelected ? '' : item.key);
                        closeDropdown();
                      }}
                      className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between gap-2 hover:bg-slate-50 cursor-pointer transition-colors ${
                        isSelected ? selectedRowCls : 'text-slate-700'
                      }`}
                    >
                      <div className="min-w-0 flex items-center gap-1.5">
                        {isSelected && <Check className="w-3.5 h-3.5 shrink-0" />}
                        <div className="min-w-0">
                          <span className="block truncate font-semibold" title={item.label}>
                            {item.label}
                          </span>
                          <span className="text-[10px] text-slate-400 font-mono">
                            {item.cases} case{item.cases === 1 ? '' : 's'}
                            {item.rateLabel ? ` • ${item.rateLabel}` : ''}
                            {` • Billed ₹${item.billed.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`}
                          </span>
                        </div>
                      </div>
                      <span className={`font-mono font-extrabold text-xs shrink-0 ${commissionText}`}>
                        ₹{item.commission.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                      </span>
                    </button>
                  </li>
                );
              })
            ) : (
              <li className="px-3 py-6 text-center text-xs text-slate-400">
                No match found for &ldquo;{query}&rdquo;
              </li>
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
