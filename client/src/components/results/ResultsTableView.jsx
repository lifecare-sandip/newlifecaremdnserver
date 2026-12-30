import React, { useState, useRef, useMemo } from 'react';
import {
  Save,
  Calculator,
  CheckCircle2,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  Info,
  Clock,
  Sparkles,
  Check,
  Loader2,
  Trash2,
  RotateCcw,
  Cpu,
  Edit,
  Upload,
  Download,
  FlaskConical,
  Layers,
  Package,
} from 'lucide-react';
import {
  getSpecimenTubeInfo,
  getTestPhaseInfo,
  evaluateResultValue,
  getDefaultHealthyValue,
  getTestOperationPermissions,
  formatUnitName,
  getDepartmentDisplayName,
  groupReportsForEntry,
} from '../../utils/labTestUtils.js';
import { useMaster } from '../../context/context.master.jsx';
import { normalizeHex6 } from '../common/HexColorPicker.jsx';
import { isFeatureEnabled } from '../../config/labConfig.js';
import SmartPromptDropdown from './SmartPromptDropdown.jsx';

export default function ResultsTableView({
  reports = [],
  resultsState = {},
  patient = {},
  masterTests = null,
  savingId = null,
  calculatingId = null,
  deletingId = null,
  uploadingId = null,
  downloadingId = null,
  onInputChange,
  onSaveSingle,
  onCalculate,
  onSetDefaultResult,
  onOpenGuide,
  onReceiveSample,
  onDeleteReport,
  onRestoreReport,
  onUploadOrder,
  onDownloadResult,
  onOpenEditReport,
  getSuggestions = () => [],
}) {
  const {
    tests: contextMasterTests = [],
    units: masterUnits = [],
    departments: masterDepartments = [],
    profiles: masterProfiles = [],
    packages: masterPackages = [],
  } = useMaster();
  const activeMasterTests = masterTests || contextMasterTests || [];
  const [focusedIndex, setFocusedIndex] = useState(null);
  const [focusedAnchorEl, setFocusedAnchorEl] = useState(null);
  const [promptDismissedId, setPromptDismissedId] = useState(null);
  const [highlightedPromptIdx, setHighlightedPromptIdx] = useState(-1);
  const inputRefs = useRef([]);

  const groupedSections = useMemo(
    () => groupReportsForEntry(reports, masterProfiles, masterPackages),
    [reports, masterProfiles, masterPackages]
  );

  const orderedReports = useMemo(
    () => groupedSections.flatMap((sec) => sec.reports),
    [groupedSections]
  );

  const focusedReport = focusedIndex !== null ? orderedReports[focusedIndex] || null : null;
  const focusedSuggestions =
    focusedReport && promptDismissedId !== focusedReport.reportId
      ? getSuggestions(focusedReport.testName, (resultsState[focusedReport.reportId] || {}).resultData)
      : [];

  const handleKeyDown = (e, idx, report) => {
    const current = resultsState[report?.reportId] || {};
    const activeList =
      report && promptDismissedId !== report.reportId
        ? getSuggestions(report.testName, current.resultData)
        : [];

    if (activeList.length > 0) {
      if (e.key === 'Escape') {
        e.preventDefault();
        setPromptDismissedId(report.reportId);
        setHighlightedPromptIdx(-1);
        return;
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setHighlightedPromptIdx((prev) => (prev + 1) % activeList.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setHighlightedPromptIdx((prev) => (prev <= 0 ? activeList.length - 1 : prev - 1));
        return;
      }
      if (e.key === 'Enter' && highlightedPromptIdx >= 0 && activeList[highlightedPromptIdx]) {
        e.preventDefault();
        onInputChange(report.reportId, 'resultData', activeList[highlightedPromptIdx]);
        setPromptDismissedId(report.reportId);
        setHighlightedPromptIdx(-1);
        return;
      }
    }

    if (e.key === 'Enter') {
      e.preventDefault();
      const hasUnsaved = current.resultData !== (report?.resultData || '');
      if (hasUnsaved && onSaveSingle && report) {
        onSaveSingle(report);
      }
      if (idx < orderedReports.length - 1 && inputRefs.current[idx + 1]) {
        inputRefs.current[idx + 1].focus();
        inputRefs.current[idx + 1].select?.();
      }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (idx < orderedReports.length - 1 && inputRefs.current[idx + 1]) {
        inputRefs.current[idx + 1].focus();
        inputRefs.current[idx + 1].select?.();
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (idx > 0 && inputRefs.current[idx - 1]) {
        inputRefs.current[idx - 1].focus();
        inputRefs.current[idx - 1].select?.();
      }
    }
  };

  // Helper to render inline mini gauge with high-contrast indicator
  const renderMiniGauge = (value, refRange) => {
    if (!value || !refRange || !refRange.includes('-')) return null;
    const parts = refRange.split('-').map((s) => parseFloat(s.replace(/[^0-9.]/g, '').trim()));
    const num = parseFloat(String(value).replace(/[^0-9.]/g, '').trim());
    if (isNaN(num) || parts.length < 2 || isNaN(parts[0]) || isNaN(parts[1])) return null;

    const [minRef, maxRef] = parts;
    const span = maxRef - minRef || 1;
    const lower = Math.max(0, minRef - span * 0.35);
    const upper = maxRef + span * 0.35;
    const total = upper - lower;
    let pct = ((num - lower) / total) * 100;
    pct = Math.max(2, Math.min(98, pct));

    const isHigh = num > maxRef;
    const isLow = num < minRef;
    const isPanic = num > maxRef * 1.5 || num < minRef * 0.6;

    return (
      <div className="w-10 h-1.5 bg-slate-200 rounded-full relative overflow-hidden shrink-0 border border-slate-300/80">
        <div className="absolute inset-y-0 left-[22%] right-[22%] bg-emerald-400/90 rounded-full" />
        <div
          className={`absolute top-0 bottom-0 w-1.5 rounded-full shadow-xs ${
            isPanic
              ? 'bg-rose-600 ring-2 ring-rose-400 animate-pulse'
              : isHigh
              ? 'bg-amber-500 ring-1 ring-amber-300'
              : isLow
              ? 'bg-sky-500 ring-1 ring-sky-300'
              : 'bg-emerald-700 ring-1 ring-emerald-500'
          }`}
          style={{ left: `calc(${pct}% - 4px)` }}
        />
      </div>
    );
  };

  return (
    <div
      data-lenis-prevent="true"
      className="bg-white rounded-xl border border-slate-200/90 shadow-2xs overflow-hidden w-full"
    >
      <div className="overflow-x-auto max-h-[calc(100vh-190px)]">
        <table className="w-full table-fixed text-left border-collapse text-sm">
          <colgroup>
            <col style={{ width: '3%' }} />
            <col style={{ width: '27%' }} />
            <col style={{ width: '8%' }} />
            <col style={{ width: '25%' }} />
            <col style={{ width: '7%' }} />
            <col style={{ width: '9%' }} />
            <col style={{ width: '9%' }} />
            <col style={{ width: '12%' }} />
          </colgroup>
          <thead className="sticky top-0 bg-slate-100/95 backdrop-blur-xs z-20 border-b border-slate-200 select-none shadow-2xs">
            <tr className="text-xs font-extrabold text-slate-700 uppercase tracking-wider">
              <th className="py-1.5 px-1 text-center">#</th>
              <th className="py-1.5 px-1.5">Test Parameter</th>
              <th className="py-1.5 px-1 text-center">Phase</th>
              <th className="py-1.5 px-1.5">Observed Reading</th>
              <th className="py-1.5 px-1">Unit</th>
              <th className="py-1.5 px-1">Ref Range</th>
              <th className="py-1.5 px-1 text-left text-xs">Evaluation</th>
              <th className="py-1.5 px-1.5 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {(() => {
              let runningIdx = 0;

              const renderReportRow = (report) => {
                const idx = runningIdx++;
              const permissions = getTestOperationPermissions(report, activeMasterTests);
              const current = resultsState[report.reportId] || {};
              const enteredVal = current.resultData;
              const evalRes = evaluateResultValue(enteredVal, report.refRange, report.unit);
              const tube = getSpecimenTubeInfo(report.sampleType, report.testName);
              const phase = getTestPhaseInfo({ ...report, status: current.status || report.status, resultData: enteredVal }, patient);
              const isSaving = savingId === report.reportId;
              const isDeleting = deletingId === report.reportId;
              const isDeleted = report.status === 'DELETED' || current.status === 'DELETED' || phase.phaseId === 'DELETED';
              const hasUnsavedVal = current.resultData !== (report.resultData || '');
              const isFocused = focusedIndex === idx;

              // High-impact dynamic highlighting
              let rowHighlightClass = 'hover:bg-blue-100/80 transition-colors';
              let inputHighlightClass = 'border-slate-300 bg-slate-50/70 focus:bg-white focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/30 text-slate-800';

              if (isDeleted) {
                rowHighlightClass = 'bg-rose-50/60 hover:bg-rose-200/80 border-l-[6px] border-l-rose-500 text-rose-950 opacity-80';
                inputHighlightClass = 'border-rose-300 bg-rose-50/40 text-slate-500 line-through';
              } else if (evalRes.status.includes('PANIC')) {
                rowHighlightClass = 'bg-rose-100/90 hover:bg-rose-200/90 border-l-[6px] border-l-rose-600 font-bold text-rose-950 shadow-xs';
                inputHighlightClass = 'border-rose-600 ring-2 ring-rose-500/70 bg-rose-50 text-rose-950 font-black shadow-xs';
              } else if (evalRes.status === 'REACTIVE') {
                rowHighlightClass = 'bg-rose-100/80 hover:bg-rose-200/85 border-l-[6px] border-l-rose-600 font-bold text-rose-950';
                inputHighlightClass = 'border-rose-600 ring-2 ring-rose-500/70 bg-rose-50 text-rose-950 font-bold shadow-xs';
              } else if (evalRes.status === 'HIGH') {
                rowHighlightClass = 'bg-amber-100/75 hover:bg-amber-200/90 border-l-[6px] border-l-amber-500 font-semibold text-amber-950 shadow-xs';
                inputHighlightClass = 'border-amber-500 ring-2 ring-amber-400/60 bg-amber-50 text-amber-950 font-bold shadow-xs';
              } else if (evalRes.status === 'LOW') {
                rowHighlightClass = 'bg-sky-100/75 hover:bg-sky-200/90 border-l-[6px] border-l-sky-500 font-semibold text-sky-950 shadow-xs';
                inputHighlightClass = 'border-sky-500 ring-2 ring-sky-400/60 bg-sky-50 text-sky-950 font-bold shadow-xs';
              } else if (hasUnsavedVal) {
                rowHighlightClass = 'bg-amber-50/80 hover:bg-amber-200/80 border-l-[6px] border-l-amber-400 font-medium';
                inputHighlightClass = 'border-amber-400 ring-2 ring-amber-300/60 bg-amber-50/60 text-amber-900 font-bold';
              } else if (evalRes.status === 'NORMAL') {
                rowHighlightClass = 'border-l-[4px] border-l-emerald-500/80 hover:bg-emerald-100/80';
                inputHighlightClass = 'border-emerald-400 bg-emerald-50/40 text-emerald-950 font-bold';
              }

              if (isFocused) {
                rowHighlightClass += ' ring-2 ring-indigo-500 bg-indigo-100/80 z-10 relative';
              }

              return (
                <tr
                  key={report.reportId || idx}
                  className={`transition-all duration-150 ${rowHighlightClass}`}
                >
                  {/* # Index & Status Indicator Dot */}
                  <td className="py-1 px-1 text-center overflow-hidden">
                    <div className="flex items-center justify-center gap-0.5">
                      {hasUnsavedVal && (
                        <span
                          className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-ping shrink-0"
                          title="Unsaved modifications"
                        />
                      )}
                      <span className="font-mono font-bold text-slate-500 text-xs">
                        {idx + 1}
                      </span>
                    </div>
                  </td>

                  {/* Diagnostic Test & Specimen Info */}
                  <td className="py-1 px-2 overflow-hidden">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {/* Specimen Tube Dot */}
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 border border-black/10 shadow-2xs ${tube.dotClass || 'bg-amber-500'}`}
                        title={`${tube.tubeName} (${tube.capColor})`}
                      />

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1 min-w-0">
                          <span
                            className={`font-bold text-[13px] leading-tight truncate block ${
                              isDeleted ? 'line-through text-slate-400' : 'text-slate-900'
                            }`}
                            title={report.testName}
                          >
                            {report.testName}
                          </span>
                          {phase.phaseId === 'RECEIVED' && (
                            <span
                              className="inline-flex items-center gap-0.5 text-[11px] font-bold text-cyan-800 bg-cyan-100 border border-cyan-300 px-1 py-0.2 rounded shrink-0"
                              title="Auto-received from laboratory analyzer"
                            >
                              <Cpu className="w-2.5 h-2.5 text-cyan-700" />
                              <span>Machine</span>
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => onOpenGuide(report.testName)}
                            title="View clinical guidance"
                            className="text-indigo-600 hover:text-indigo-800 transition-colors cursor-pointer shrink-0"
                          >
                            <Info className="w-3 h-3" />
                          </button>
                          {normalizeHex6(report.color) && (
                            <span
                              className="w-2.5 h-2.5 rounded-full border border-black/15 shrink-0"
                              style={{ backgroundColor: `#${normalizeHex6(report.color)}` }}
                              title={`Report Color: #${normalizeHex6(report.color)}`}
                            />
                          )}
                        </div>
                        <div className="text-xs text-slate-400 truncate flex items-center gap-1 leading-tight mt-0.5">
                          <span className="truncate">{report.deptDisplayName || getDepartmentDisplayName(report.deptName, tube.department, masterDepartments)}</span>
                          <span className="shrink-0">•</span>
                          <span className="shrink-0">{tube.tubeName}</span>
                        </div>
                      </div>
                    </div>
                  </td>

                  {/* Phase Status */}
                  <td className="py-1 px-1 text-center overflow-hidden">
                    <span
                      className={`inline-flex items-center gap-1 text-[11px] font-extrabold px-1.5 py-0.5 rounded-full border shadow-2xs ${phase.theme.badgeBg}`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${phase.theme.dot} shrink-0`} />
                      <span className="truncate">{phase.shortLabel}</span>
                    </span>
                  </td>

                  {/* Observed Reading Input */}
                  <td className="py-1 px-2 overflow-hidden">
                    {permissions.possibleEntry ? (
                      <>
                        <div className="relative flex items-center">
                          <input
                            ref={(el) => (inputRefs.current[idx] = el)}
                            type="text"
                            value={current.resultData || ''}
                            onChange={(e) => {
                              setPromptDismissedId(null);
                              setHighlightedPromptIdx(-1);
                              onInputChange(report.reportId, 'resultData', e.target.value);
                            }}
                            onKeyDown={(e) => handleKeyDown(e, idx, report)}
                            onFocus={(e) => {
                              setFocusedIndex(idx);
                              setFocusedAnchorEl(e.currentTarget);
                              setPromptDismissedId(null);
                              setHighlightedPromptIdx(-1);
                            }}
                            onBlur={() => {
                              setFocusedIndex(null);
                              setFocusedAnchorEl(null);
                            }}
                            placeholder={getDefaultHealthyValue(report.refRange, report.testName) || 'Enter reading'}
                            className={`w-full pl-2.5 ${
                              hasUnsavedVal || isSaving
                                ? 'pr-8'
                                : permissions.possibleCalculate && permissions.possibleDownload
                                ? 'pr-14'
                                : permissions.possibleCalculate || permissions.possibleDownload
                                ? 'pr-8'
                                : 'pr-2.5'
                            } py-1 rounded-lg text-sm font-mono font-bold transition-all border outline-none ${inputHighlightClass}`}
                          />
                          {hasUnsavedVal || isSaving ? (
                            /* When user starts typing / has unsaved edits, swap to Save button */
                            <button
                              type="button"
                              onClick={() => onSaveSingle(report)}
                              disabled={isSaving}
                              title="Save reading (or press Enter)"
                              className="absolute right-1 top-1/2 -translate-y-1/2 p-1 rounded-md bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white shadow-xs transition-all cursor-pointer disabled:opacity-50"
                            >
                              {isSaving ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Save className="w-3.5 h-3.5" />
                              )}
                            </button>
                          ) : (
                            <div className="absolute right-1 top-1/2 -translate-y-1/2 flex items-center gap-0.5">
                              {/* Calculate button right beside the result value */}
                              {permissions.possibleCalculate && (
                                <button
                                  type="button"
                                  onClick={() => onCalculate(report.reportId)}
                                  disabled={calculatingId === report.reportId || isSaving}
                                  title="Evaluate automated formula calculation"
                                  className="p-1 rounded-md bg-indigo-50 hover:bg-indigo-100 active:scale-95 text-indigo-600 hover:text-indigo-800 border border-indigo-200 shadow-2xs transition-all cursor-pointer disabled:opacity-50 shrink-0"
                                >
                                  {calculatingId === report.reportId ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-600" />
                                  ) : (
                                    <Calculator className="w-3.5 h-3.5" />
                                  )}
                                </button>
                              )}

                              {/* Download button to fetch reading from analyzer equipment */}
                              {isFeatureEnabled('lisFeatures') && permissions.possibleDownload && (
                                <button
                                  type="button"
                                  onClick={() => onDownloadResult && onDownloadResult(report)}
                                  disabled={downloadingId === report.reportId || isSaving || isDeleting}
                                  title="Download reading from analyzer equipment (DOWNLOADRESULT)"
                                  className="p-1 rounded-md bg-violet-50 hover:bg-violet-100 active:scale-95 text-violet-600 hover:text-violet-700 border border-violet-200 shadow-2xs transition-all cursor-pointer disabled:opacity-50 shrink-0"
                                >
                                  {downloadingId === report.reportId ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin text-violet-600" />
                                  ) : (
                                    <Download className="w-3.5 h-3.5" />
                                  )}
                                </button>
                              )}
                            </div>
                          )}
                        </div>

                        {/* Multi-run version options (resultData1 through resultData5) */}
                        {(() => {
                          const vers = [
                            { num: 1, val: report.resultData1 },
                            { num: 2, val: report.resultData2 },
                            { num: 3, val: report.resultData3 },
                            { num: 4, val: report.resultData4 },
                            { num: 5, val: report.resultData5 },
                          ].filter((v) => v.val !== undefined && v.val !== null && String(v.val).trim() !== '');

                          if (vers.length === 0) return null;

                          return (
                            <div className="flex items-center gap-1.5 mt-1.5 flex-wrap select-none">
                              <span className="text-[11px] text-purple-800 font-bold uppercase tracking-wider">Runs:</span>
                              {vers.map((v) => {
                                const isDefault = String(current.resultData || '').trim() === String(v.val).trim();
                                return (
                                  <div
                                    key={v.num}
                                    className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-lg border transition-all ${
                                      isDefault
                                        ? 'bg-purple-100 border-purple-400 font-bold text-purple-950 shadow-2xs'
                                        : 'bg-[#f6effe] border-purple-200 text-slate-800'
                                    }`}
                                  >
                                    <span className="font-mono font-bold">v{v.num}: {v.val}</span>
                                    {isDefault ? (
                                      <span className="text-[11px] font-extrabold text-emerald-700 ml-1">✓ Default</span>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          onInputChange(report.reportId, 'resultData', v.val);
                                          if (onSetDefaultResult) onSetDefaultResult(report.reportId, v.num);
                                        }}
                                        className="ml-1 bg-red-600 hover:bg-red-700 active:scale-95 text-white font-bold text-[11px] px-1.5 py-0.2 rounded cursor-pointer shadow-2xs transition-all"
                                        title={`Set Version v${v.num} (${v.val}) as Default Result`}
                                      >
                                        ✓ Set
                                      </button>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          );
                        })()}
                      </>
                    ) : (
                      <div
                        className="w-full px-2.5 py-1 rounded-lg text-sm font-mono font-semibold bg-slate-100/90 text-slate-600 border border-slate-200 select-none flex items-center justify-between"
                        title="Result entry option is disabled for this test parameter"
                      >
                        <span className="truncate">{current.resultData || '—'}</span>
                        <span className="text-[11px] font-extrabold text-slate-400 uppercase tracking-wider ml-1 bg-slate-200/80 px-1.5 py-0.2 rounded shrink-0">
                          Entry Disabled
                        </span>
                      </div>
                    )}
                  </td>


                  {/* Unit */}
                  <td className="py-1 px-1 font-mono text-xs font-semibold text-slate-700 truncate" title={formatUnitName(report.unit || report.unitName, masterUnits) || '-'}>
                    {formatUnitName(report.unit || report.unitName, masterUnits) || '-'}
                  </td>

                  {/* Reference Range */}
                  <td className="py-1 px-1 overflow-hidden">
                    <span className="text-xs font-mono font-bold bg-slate-100 text-slate-800 px-1.5 py-0.5 rounded border border-slate-200 inline-block truncate max-w-full" title={report.refRange || 'Standard'}>
                      {report.refRange || 'Standard'}
                    </span>
                  </td>

                  {/* Clinical Evaluation & Mini Gauge */}
                  <td className="py-1 px-1 overflow-hidden">
                    {evalRes.status !== 'EMPTY' ? (
                      <div className="flex flex-col items-start gap-0.5 min-w-0">
                        <span
                          className={`inline-flex items-center gap-0.5 text-[11px] font-extrabold px-1.5 py-0.5 rounded border shadow-2xs max-w-full truncate ${
                            evalRes.status.includes('PANIC')
                              ? 'bg-rose-600 text-white border-rose-700 animate-pulse shadow-rose-300'
                              : evalRes.status === 'REACTIVE'
                              ? 'bg-rose-600 text-white border-rose-700 font-extrabold'
                              : evalRes.status === 'HIGH'
                              ? 'bg-amber-500 text-white border-amber-600 font-extrabold shadow-amber-200'
                              : evalRes.status === 'LOW'
                              ? 'bg-sky-600 text-white border-sky-700 font-extrabold shadow-sky-200'
                              : evalRes.status === 'NORMAL'
                              ? 'bg-emerald-100 text-emerald-800 border-emerald-300 font-bold'
                              : 'bg-slate-100 text-slate-800 border-slate-200 font-medium'
                          }`}
                        >
                          {evalRes.status === 'NORMAL' && <CheckCircle2 className="w-2.5 h-2.5 text-emerald-600 shrink-0" />}
                          {evalRes.status === 'HIGH' && <TrendingUp className="w-2.5 h-2.5 text-white shrink-0" />}
                          {evalRes.status === 'LOW' && <TrendingDown className="w-2.5 h-2.5 text-white shrink-0" />}
                          {evalRes.status.includes('PANIC') && (
                            <AlertTriangle className="w-2.5 h-2.5 text-white animate-bounce shrink-0" />
                          )}
                          <span>{evalRes.label}</span>
                        </span>
                        {renderMiniGauge(enteredVal, report.refRange)}
                      </div>
                    ) : (
                      <span className="text-xs text-slate-400 font-medium italic">Awaiting</span>
                    )}
                  </td>

                  {/* Actions */}
                  <td className="py-1 px-1 text-right">
                    <div className="flex items-center justify-end gap-0.5 shrink-0 whitespace-nowrap">
                      {isDeleted ? (
                        <button
                          type="button"
                          onClick={() => onRestoreReport && onRestoreReport(report)}
                          disabled={isDeleting}
                          title="Restore deleted test parameter"
                          className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white rounded-md text-[13px] font-bold shadow-2xs transition-all cursor-pointer disabled:opacity-50 shrink-0"
                        >
                          {isDeleting ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <RotateCcw className="w-3 h-3" />
                          )}
                          <span>Restore</span>
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => onOpenEditReport && onOpenEditReport(report)}
                            title="Edit Test Details (Name, Rate, Specimen, Method, Range, Unit, Comment)"
                            className="p-1 rounded-md border font-bold text-sm bg-white hover:bg-blue-50 text-slate-600 hover:text-blue-600 border-slate-200 hover:border-blue-300 transition-all cursor-pointer shadow-2xs shrink-0"
                          >
                            <Edit className="w-3 h-3" />
                          </button>

                          {/* Upload Order to Analyzer (UPLOADORDER) - Only show if LIS features & possibleUpload are enabled */}
                          {isFeatureEnabled('lisFeatures') && permissions.possibleUpload && (
                            <button
                              type="button"
                              onClick={() => onUploadOrder && onUploadOrder(report)}
                              disabled={uploadingId === report.reportId || isSaving || isDeleting}
                              title="Upload order to analyzer equipment (UPLOADORDER)"
                              className="p-1 rounded-md border font-bold text-sm bg-white hover:bg-sky-50 text-sky-600 hover:text-sky-700 border-slate-200 hover:border-sky-300 transition-all cursor-pointer shadow-2xs disabled:opacity-50 shrink-0"
                            >
                              {uploadingId === report.reportId ? (
                                <Loader2 className="w-3 h-3 animate-spin text-sky-600" />
                              ) : (
                                <Upload className="w-3 h-3" />
                              )}
                            </button>
                          )}

                          {/* Calculate Formula - Only show if possibleCalculate is true */}
                          {permissions.possibleCalculate && (
                            <button
                              type="button"
                              onClick={() => onCalculate(report.reportId)}
                              disabled={calculatingId === report.reportId || isSaving}
                              title="Evaluate automated formula calculation"
                              className="p-1 bg-white hover:bg-indigo-50 border border-slate-200 hover:border-indigo-300 text-slate-600 hover:text-indigo-600 rounded-md transition-colors cursor-pointer disabled:opacity-50 shrink-0"
                            >
                              {calculatingId === report.reportId ? (
                                <Loader2 className="w-3 h-3 animate-spin text-indigo-600" />
                              ) : (
                                <Calculator className="w-3 h-3" />
                              )}
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => onDeleteReport && onDeleteReport(report)}
                            disabled={isDeleting}
                            title="Delete test parameter"
                            className="p-1 bg-white hover:bg-rose-50 border border-slate-200 hover:border-rose-300 text-slate-400 hover:text-rose-600 rounded-md transition-colors cursor-pointer disabled:opacity-50 shrink-0"
                          >
                            {isDeleting ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <Trash2 className="w-3 h-3" />
                            )}
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
                );
              };

              const renderSectionHeader = (kind, label, count, isNested = false) => {
                const isProfile = kind === 'PROFILE';
                const isPackage = kind === 'PACKAGE';
                const SectionIcon = isPackage ? Package : isProfile ? Layers : FlaskConical;

                const headerBg = isNested
                  ? isProfile
                    ? 'bg-purple-50/60 border-y border-purple-200/70 border-l-4 border-l-emerald-500 text-purple-950'
                    : 'bg-blue-50/50 border-y border-blue-200/60 border-l-4 border-l-emerald-500 text-blue-950'
                  : isPackage
                  ? 'bg-emerald-50/90 border-y border-emerald-200/80 text-emerald-950'
                  : isProfile
                  ? 'bg-purple-50/90 border-y border-purple-200/80 text-purple-950'
                  : 'bg-blue-50/80 border-y border-blue-200/70 text-blue-950';

                const badgeClass = isPackage
                  ? 'bg-emerald-600 text-white'
                  : isProfile
                  ? 'bg-purple-600 text-white'
                  : 'bg-blue-600 text-white';

                const badgeText = isPackage ? 'PACKAGE' : isProfile ? 'PROFILE' : 'TESTS';

                return (
                  <tr className={headerBg}>
                    <td colSpan={8} className={isNested ? 'py-1 px-2.5 pl-6' : 'py-1.5 px-2.5'}>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-xs font-extrabold uppercase tracking-wider shrink-0 shadow-2xs ${badgeClass}`}>
                            <SectionIcon className="w-2.5 h-2.5" />
                            <span>{badgeText}</span>
                          </span>
                          <span className={`font-extrabold tracking-tight truncate ${isNested ? 'text-[13px]' : 'text-sm'}`}>
                            {kind === 'TEST' ? 'Individual Tests' : label}
                          </span>
                        </div>
                        <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-white/80 border border-slate-200/80 text-slate-700 shrink-0">
                          {count} {count === 1 ? 'Test' : 'Tests'}
                        </span>
                      </div>
                    </td>
                  </tr>
                );
              };

              return groupedSections.map((section) => {
                const hasSubSections = section.kind === 'PACKAGE' && Array.isArray(section.subSections) && section.subSections.length > 0;
                return (
                  <React.Fragment key={section.key}>
                    {renderSectionHeader(section.kind, section.label, section.reports.length, false)}
                    {hasSubSections
                      ? section.subSections.map((sub) => (
                          <React.Fragment key={sub.key}>
                            {renderSectionHeader(sub.kind, sub.label, sub.reports.length, true)}
                            {sub.reports.map((report) => renderReportRow(report))}
                          </React.Fragment>
                        ))
                      : section.reports.map((report) => renderReportRow(report))}
                  </React.Fragment>
                );
              });
            })()}
          </tbody>
        </table>
      </div>
      <SmartPromptDropdown
        isOpen={Boolean(focusedReport && focusedSuggestions.length > 0)}
        anchorEl={focusedAnchorEl}
        suggestions={focusedSuggestions}
        highlightedIdx={highlightedPromptIdx}
        onHover={setHighlightedPromptIdx}
        onSelect={(phrase) => {
          if (!focusedReport) return;
          onInputChange(focusedReport.reportId, 'resultData', phrase);
          setPromptDismissedId(focusedReport.reportId);
          setHighlightedPromptIdx(-1);
        }}
      />
    </div>
  );
}
