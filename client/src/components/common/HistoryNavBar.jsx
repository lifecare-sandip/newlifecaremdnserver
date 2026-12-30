import React, { useEffect, useState, useCallback } from 'react';
import { useLocation, useNavigate, useNavigationType } from 'react-router-dom';
import { ArrowLeft, ArrowRight } from 'lucide-react';

const TAB_LABELS = {
  profile: 'Patient Profile',
  tests: 'Test Selection',
  results: 'Results Entry',
  billing: 'Billing & Invoice',
  report: 'Report Preview',
  journey: 'Patient Journey',
};

const getRouteLabel = (pathname = '/', search = '') => {
  if (pathname === '/') return 'Dashboard';
  if (pathname === '/patients') return 'Patient Directory';
  if (pathname === '/results') return 'Results Entry';
  if (pathname === '/commissions') return 'Commissions & Referrals';
  if (pathname === '/billing') return 'Billing & Ledger';
  if (pathname === '/master') return 'Master Catalog';
  if (/^\/master\/template\//.test(pathname)) return 'Template Editor';
  if (/^\/patients\/[^/]+\/template\//.test(pathname)) return 'Template Editor';
  if (/^\/patients\/[^/]+/.test(pathname)) {
    const params = new URLSearchParams(search);
    const tab = (params.get('tab') || 'profile').toLowerCase();
    return TAB_LABELS[tab] || 'Patient Profile';
  }
  return 'Workspace';
};

/**
 * Compact global Back & Forward history toolbar for all protected portal pages.
 * Tracks SPA PUSH/REPLACE/POP transitions accurately so Back/Forward stays inside the app.
 */
export default function HistoryNavBar() {
  const navigate = useNavigate();
  const location = useLocation();
  const navigationType = useNavigationType();

  const [historyState, setHistoryState] = useState(() => ({
    stack: [
      {
        key: location.key || 'initial',
        path: `${location.pathname}${location.search}`,
        label: getRouteLabel(location.pathname, location.search),
      },
    ],
    index: 0,
  }));

  useEffect(() => {
    const fullPath = `${location.pathname}${location.search}`;
    const entryKey = location.key || fullPath;
    const label = getRouteLabel(location.pathname, location.search);

    setHistoryState((prev) => {
      const current = prev.stack[prev.index];
      if (current && current.key === entryKey && current.path === fullPath) {
        return prev;
      }

      if (navigationType === 'POP') {
        const matchedIdx = prev.stack.findIndex((item) => item.key === entryKey);
        if (matchedIdx !== -1) {
          return { ...prev, index: matchedIdx };
        }
        // Fallback match by path if browser popped an entry with a regenerated key
        const pathIdx = prev.stack.findIndex((item) => item.path === fullPath);
        if (pathIdx !== -1) {
          const updated = [...prev.stack];
          updated[pathIdx] = { key: entryKey, path: fullPath, label };
          return { stack: updated, index: pathIdx };
        }
      }

      if (navigationType === 'REPLACE') {
        const nextStack = [...prev.stack];
        nextStack[prev.index] = { key: entryKey, path: fullPath, label };
        return { stack: nextStack, index: prev.index };
      }

      // Default PUSH navigation: drop forward redo history above current index and append new entry
      const nextStack = [...prev.stack.slice(0, prev.index + 1), { key: entryKey, path: fullPath, label }];
      return {
        stack: nextStack,
        index: nextStack.length - 1,
      };
    });
  }, [location.key, location.pathname, location.search, navigationType]);

  const canGoBack = historyState.index > 0;
  const canGoForward = historyState.index < historyState.stack.length - 1;
  const prevEntry = canGoBack ? historyState.stack[historyState.index - 1] : null;
  const currentEntry = historyState.stack[historyState.index];
  const nextEntry = canGoForward ? historyState.stack[historyState.index + 1] : null;

  const handleBack = useCallback(() => {
    if (!canGoBack) return;
    navigate(-1);
  }, [canGoBack, navigate]);

  const handleForward = useCallback(() => {
    if (!canGoForward) return;
    navigate(1);
  }, [canGoForward, navigate]);

  return (
    <div className="mb-2.5 flex items-center justify-between gap-2 bg-white/95 border border-slate-200/90 rounded-xl px-2.5 py-1.5 shadow-2xs w-full min-w-0">
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={handleBack}
          disabled={!canGoBack}
          title={prevEntry ? `Back to ${prevEntry.label}` : 'No previous page'}
          aria-label="Go Back"
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border transition-all ${
            canGoBack
              ? 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100 hover:text-slate-900 active:scale-95 cursor-pointer shadow-2xs'
              : 'bg-slate-50 border-slate-200/70 text-slate-300 cursor-not-allowed'
          }`}
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back</span>
        </button>

        <button
          type="button"
          onClick={handleForward}
          disabled={!canGoForward}
          title={nextEntry ? `Forward to ${nextEntry.label}` : 'No next page'}
          aria-label="Go Forward"
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border transition-all ${
            canGoForward
              ? 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100 hover:text-slate-900 active:scale-95 cursor-pointer shadow-2xs'
              : 'bg-slate-50 border-slate-200/70 text-slate-300 cursor-not-allowed'
          }`}
        >
          <span>Forward</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex items-center gap-1.5 min-w-0 text-[11px] text-slate-500">
        {prevEntry && (
          <span className="hidden sm:inline truncate max-w-[180px] text-slate-400">
            {prevEntry.label} →
          </span>
        )}
        <span className="font-bold text-slate-700 truncate bg-slate-100/80 border border-slate-200/70 px-2 py-0.5 rounded-md">
          {currentEntry?.label}
        </span>
      </div>
    </div>
  );
}
