import React, { useMemo, useState } from 'react';
import {
  Save,
  Calculator,
  CheckCircle2,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  Info,
  Clock,
  FlaskConical,
  Sparkles,
  Award,
  ShieldCheck,
  Check,
  Loader2,
  Trash2,
  RotateCcw,
  Cpu,
  Edit,
  Upload,
  Download,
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
import { isFeatureEnabled } from '../../config/labConfig.js';
import SmartPromptDropdown from './SmartPromptDropdown.jsx';

export default function ResultsCardView({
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
  const [focusedReportId, setFocusedReportId] = useState(null);
  const [focusedAnchorEl, setFocusedAnchorEl] = useState(null);
  const [promptDismissedId, setPromptDismissedId] = useState(null);
  const [highlightedPromptIdx, setHighlightedPromptIdx] = useState(-1);

  const focusedReport = useMemo(
    () => reports.find((r) => r.reportId === focusedReportId) || null,
    [reports, focusedReportId]
  );

  const focusedSuggestions =
    focusedReport && promptDismissedId !== focusedReport.reportId
      ? getSuggestions(focusedReport.testName, (resultsState[focusedReport.reportId] || {}).resultData)
      : [];

  const handlePromptKeyDown = (e, report, current) => {
    const activeList =
      report && promptDismissedId !== report.reportId
        ? getSuggestions(report.testName, current.resultData)
        : [];
    if (activeList.length === 0) return;

    if (e.key === 'Escape') {
      e.preventDefault();
      setPromptDismissedId(report.reportId);
      setHighlightedPromptIdx(-1);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedPromptIdx((prev) => (prev + 1) % activeList.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedPromptIdx((prev) => (prev <= 0 ? activeList.length - 1 : prev - 1));
    } else if (e.key === 'Enter' && highlightedPromptIdx >= 0 && activeList[highlightedPromptIdx]) {
      e.preventDefault();
      onInputChange(report.reportId, 'resultData', activeList[highlightedPromptIdx]);
      setPromptDismissedId(report.reportId);
      setHighlightedPromptIdx(-1);
    }
  };

  const groupedSections = useMemo(
    () => groupReportsForEntry(reports, masterProfiles, masterPackages),
    [reports, masterProfiles, masterPackages]
  );

  const renderSectionBanner = (kind, label, count, isNested = false) => {
    const isProfile = kind === 'PROFILE';
    const isPackage = kind === 'PACKAGE';
    const SectionIcon = isPackage ? Package : isProfile ? Layers : FlaskConical;

    const headerBg = isNested
      ? isProfile
        ? 'bg-purple-50/60 border-purple-200/80 text-purple-950'
        : 'bg-blue-50/60 border-blue-200/80 text-blue-950'
      : isPackage
      ? 'bg-emerald-50/90 border-emerald-200 text-emerald-950'
      : isProfile
      ? 'bg-purple-50/90 border-purple-200 text-purple-950'
      : 'bg-blue-50/80 border-blue-200 text-blue-950';

    const badgeClass = isPackage
      ? 'bg-emerald-600 text-white'
      : isProfile
      ? 'bg-purple-600 text-white'
      : 'bg-blue-600 text-white';

    const badgeText = isPackage ? 'PACKAGE' : isProfile ? 'PROFILE' : 'TESTS';

    return (
      <div className={`${isNested ? 'px-2.5 py-1 rounded-lg' : 'px-3 py-1.5 rounded-xl'} border flex items-center justify-between gap-2 ${headerBg}`}>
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
    );
  };

  const renderReportCard = (report, idx, activeSection) => {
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

        let cardHighlightClass = 'bg-white border-slate-200/90 shadow-2xs hover:shadow-xs';
        let inputHighlightClass = 'border-slate-300 bg-slate-50/70 focus:bg-white focus:border-indigo-500 text-slate-800';

        if (isDeleted) {
          cardHighlightClass = 'bg-rose-50/60 border-rose-300 border-l-[6px] border-l-rose-500 opacity-80';
          inputHighlightClass = 'border-rose-300 bg-rose-50/40 text-slate-500 line-through';
        } else if (evalRes.status.includes('PANIC')) {
          cardHighlightClass = 'bg-rose-100/80 border-rose-400 border-l-[6px] border-l-rose-600 ring-2 ring-rose-500/30';
          inputHighlightClass = 'border-rose-600 ring-2 ring-rose-500/70 bg-rose-50 text-rose-950 font-black shadow-xs';
        } else if (evalRes.status === 'REACTIVE') {
          cardHighlightClass = 'bg-rose-50/90 border-rose-300 border-l-[6px] border-l-rose-600 ring-1 ring-rose-400/20';
          inputHighlightClass = 'border-rose-600 ring-2 ring-rose-500/70 bg-rose-50 text-rose-950 font-bold shadow-xs';
        } else if (evalRes.status === 'HIGH') {
          cardHighlightClass = 'bg-amber-50/90 border-amber-300 border-l-[6px] border-l-amber-500 ring-1 ring-amber-400/20';
          inputHighlightClass = 'border-amber-500 ring-2 ring-amber-400/60 bg-amber-50 text-amber-950 font-bold shadow-xs';
        } else if (evalRes.status === 'LOW') {
          cardHighlightClass = 'bg-sky-50/90 border-sky-300 border-l-[6px] border-l-sky-500 ring-1 ring-sky-400/20';
          inputHighlightClass = 'border-sky-500 ring-2 ring-sky-400/60 bg-sky-50 text-sky-950 font-bold shadow-xs';
        } else if (hasUnsavedVal) {
          cardHighlightClass = 'bg-amber-50/50 border-amber-300 border-l-[6px] border-l-amber-400 ring-1 ring-amber-400/40';
          inputHighlightClass = 'border-amber-400 ring-2 ring-amber-300/60 bg-amber-50/60 text-amber-900 font-bold';
        } else if (evalRes.status === 'NORMAL') {
          cardHighlightClass = 'bg-white border-slate-200 border-l-[4px] border-l-emerald-500';
          inputHighlightClass = 'border-emerald-400 bg-emerald-50/40 text-emerald-950 font-bold';
        }

        const availableVersions = [
          { num: 1, val: report.resultData1 },
          { num: 2, val: report.resultData2 },
          { num: 3, val: report.resultData3 },
          { num: 4, val: report.resultData4 },
          { num: 5, val: report.resultData5 },
        ].filter(
          (v) => v.val !== undefined && v.val !== null && String(v.val).trim() !== ''
        );

        return (
          <div
            key={report.reportId || idx}
            className={`rounded-2xl border-2 border-teal-500/80 bg-white flex overflow-hidden shadow-xs transition-all relative ${cardHighlightClass}`}
          >
            {/* Left Vertical Ribbon (e.g. IMMUPA / BIOCH) */}
            <div className="w-7 sm:w-8 bg-[#1a388a] text-white flex flex-col items-center justify-center shrink-0 select-none py-2 px-1">
              <span className="text-xs font-black uppercase tracking-widest [writing-mode:vertical-rl] rotate-180">
                {report.deptDisplayName || getDepartmentDisplayName(report.deptName, tube.department, masterDepartments) || 'LAB'}
              </span>
            </div>

            {/* Main Card Body */}
            <div className="flex-1 p-3 flex flex-col justify-between gap-2 min-w-0">
              <div>
                {/* Top row: Brown profile pill and Red circular tube button */}
                <div className="flex items-center justify-between gap-1.5 mb-2">
                  <span
                    className="inline-flex items-center text-[13px] font-bold text-white bg-[#823a1a] px-2.5 py-0.5 rounded-md shadow-2xs truncate max-w-[190px]"
                    title={activeSection.kind !== 'TEST' ? activeSection.label : tube.department}
                  >
                    {activeSection.kind !== 'TEST' ? activeSection.label : (tube.department || 'LAB')}
                  </span>

                  <button
                    type="button"
                    onClick={() => onDeleteReport && onDeleteReport(report)}
                    disabled={isDeleting}
                    className="w-7 h-7 rounded-full bg-[#ef4444] hover:bg-rose-600 text-white flex items-center justify-center shrink-0 shadow-2xs transition-transform active:scale-90 cursor-pointer"
                    title={isDeleted ? 'Test parameter deleted' : `Sample Tube: ${tube.tubeName} (${tube.capColor})`}
                  >
                    <FlaskConical className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Test Name & Method Subtitle */}
                <div className="mb-2.5">
                  <h4
                    className={`font-black text-lg tracking-tight text-[#162d59] leading-snug ${
                      isDeleted ? 'line-through text-slate-400' : ''
                    }`}
                  >
                    {report.testName}
                  </h4>
                  <div className="text-sm font-bold text-slate-600 uppercase mt-0.5 tracking-wider">
                    {report.method || report.sampleType || tube.department || 'Standard'}
                  </div>
                </div>

                {/* Observed Reading Green Badge & Arrow Trend Controls */}
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#156e3b] text-white font-mono font-bold text-sm shadow-xs min-w-[125px]">
                    <span className="text-base">
                      {current.resultData !== undefined && current.resultData !== ''
                        ? current.resultData
                        : getDefaultHealthyValue(report.refRange, report.testName) || '0'}
                    </span>
                    <span className="text-[13px] text-emerald-200 font-sans font-medium">
                      {formatUnitName(report.unit || report.unitName, masterUnits)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onOpenGuide(report.testName)}
                      title="View clinical guidance"
                      className="text-emerald-300 hover:text-white transition-colors cursor-pointer ml-auto"
                    >
                      <Info className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {permissions.possibleEntry && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          const lowVal = report.refRange?.split('-')[0]?.trim();
                          if (lowVal && !isNaN(Number(lowVal))) {
                            onInputChange(report.reportId, 'resultData', lowVal);
                          }
                        }}
                        className="w-7 h-7 rounded-lg bg-[#10b981] hover:bg-emerald-600 text-white flex items-center justify-center font-bold text-sm shadow-2xs transition-all active:scale-95 cursor-pointer"
                        title="Set lower reference limit or downward trend"
                      >
                        <span className="w-4 h-4 rounded-full border border-white flex items-center justify-center text-xs">
                          ↓
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const parts = report.refRange?.split('-');
                          const highVal = parts && parts.length > 1 ? parts[1]?.trim() : '';
                          if (highVal && !isNaN(Number(highVal))) {
                            onInputChange(report.reportId, 'resultData', highVal);
                          }
                        }}
                        className="w-7 h-7 rounded-lg bg-[#10b981] hover:bg-emerald-600 text-white flex items-center justify-center font-bold text-sm shadow-2xs transition-all active:scale-95 cursor-pointer"
                        title="Set upper reference limit or upward trend"
                      >
                        <span className="w-4 h-4 rounded-full border border-white flex items-center justify-center text-xs">
                          ↑
                        </span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Analyzer Multi-Run Versions (resultData1 through resultData5) */}
                {availableVersions.length > 0 ? (
                  <div className="space-y-1.5 select-none my-2">
                    {availableVersions.map((v) => {
                      const isDefault =
                        String(current.resultData || '').trim() === String(v.val).trim();
                      return (
                        <div
                          key={v.num}
                          className="flex items-center gap-2"
                        >
                          <div
                            className={`flex-1 flex items-center justify-start gap-3 px-3 py-1.5 rounded-xl border transition-all ${
                              isDefault
                                ? 'bg-[#ecd6f7] border-purple-400 ring-1 ring-purple-400/50 shadow-2xs'
                                : 'bg-[#f4e8fb] border-purple-200'
                            }`}
                          >
                            <span className="font-mono font-bold text-sm text-purple-950">
                              v{v.num}
                            </span>
                            <span className="font-extrabold text-sm text-slate-900 font-mono truncate">
                              {v.val} {formatUnitName(report.unit || report.unitName, masterUnits)}
                            </span>
                          </div>

                          {!isDefault && (
                            <button
                              type="button"
                              onClick={() => {
                                onInputChange(report.reportId, 'resultData', v.val);
                                if (onSetDefaultResult) onSetDefaultResult(report.reportId, v.num);
                              }}
                              className="shrink-0 inline-flex items-center gap-1 bg-[#e11d2b] hover:bg-red-700 active:scale-95 text-white font-bold text-sm px-3 py-1.5 rounded-xl shadow-xs transition-all cursor-pointer"
                              title={`Set v${v.num} (${v.val}) as Default Result`}
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Set</span>
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : null}

                {/* Inline Manual Input with Auto Default */}
                {permissions.possibleEntry ? (
                  <div className="relative mt-2">
                    <input
                      type="text"
                      value={current.resultData || ''}
                      onChange={(e) => {
                        setPromptDismissedId(null);
                        setHighlightedPromptIdx(-1);
                        onInputChange(report.reportId, 'resultData', e.target.value);
                      }}
                      onKeyDown={(e) => handlePromptKeyDown(e, report, current)}
                      onFocus={(e) => {
                        setFocusedReportId(report.reportId);
                        setFocusedAnchorEl(e.currentTarget);
                        setPromptDismissedId(null);
                        setHighlightedPromptIdx(-1);
                      }}
                      onBlur={() => {
                        setFocusedReportId(null);
                        setFocusedAnchorEl(null);
                      }}
                      placeholder={getDefaultHealthyValue(report.refRange, report.testName) || 'Enter reading'}
                      className={`w-full pl-2.5 pr-18 py-1 rounded-xl text-sm font-mono font-bold transition-all border outline-none ${inputHighlightClass}`}
                    />
                    <div className="absolute right-1.5 top-1/2 -translate-y-1/2 flex items-center gap-1">
                      {hasUnsavedVal || isSaving ? (
                        <button
                          type="button"
                          onClick={() => onSaveSingle(report)}
                          disabled={isSaving}
                          title="Save result for this parameter"
                          className="p-1 rounded-md bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white shadow-xs transition-all cursor-pointer disabled:opacity-50"
                        >
                          {isSaving ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Save className="w-3.5 h-3.5" />
                          )}
                        </button>
                      ) : (
                        <>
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
                        </>
                      )}
                      <span className="text-xs font-mono font-semibold text-slate-500">
                        {formatUnitName(report.unit || report.unitName, masterUnits)}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div
                    className="w-full px-2.5 py-1.5 rounded-xl text-sm font-mono font-bold bg-slate-100 text-slate-600 border border-slate-200 flex items-center justify-between mt-2 select-none"
                    title="Result entry option is disabled for this test parameter"
                  >
                    <span className="truncate">{current.resultData || '—'} {formatUnitName(report.unit || report.unitName, masterUnits)}</span>
                    <span className="text-[11px] font-extrabold text-slate-400 uppercase bg-slate-200/80 px-1.5 py-0.5 rounded">
                      Entry Disabled
                    </span>
                  </div>
                )}
              </div>

              {/* Bottom Section: Edit Report Button & Action Footer */}
              <div className="pt-2 border-t border-slate-100 space-y-2">
                {/* Full-width "Edit Report" button matching screenshot */}
                <button
                  type="button"
                  onClick={() => onOpenEditReport && onOpenEditReport(report)}
                  className="w-full py-2 bg-[#3b5ae8] hover:bg-blue-700 active:scale-95 text-white font-bold text-sm rounded-xl shadow-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Edit className="w-3.5 h-3.5" />
                  <span>Edit Report</span>
                </button>

                {/* Diagnostics Status and Actions */}
                <div className="flex items-center justify-between gap-1.5 pt-0.5">
                  <div className="min-w-0">
                    {evalRes.status !== 'EMPTY' ? (
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-extrabold px-1.5 py-0.5 rounded border shadow-2xs truncate ${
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
                        {evalRes.status.includes('PANIC') && <AlertTriangle className="w-2.5 h-2.5 text-white animate-bounce shrink-0" />}
                        <span className="truncate">{evalRes.label}</span>
                      </span>
                    ) : (
                      <span className="text-xs text-slate-400 italic">Ref: {report.refRange || 'Standard'}</span>
                    )}
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {isDeleted ? (
                      <button
                        type="button"
                        onClick={() => onRestoreReport && onRestoreReport(report)}
                        disabled={isDeleting}
                        title="Restore test parameter"
                        className="inline-flex items-center gap-1 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-bold text-sm px-2.5 py-1 rounded-md shadow-2xs transition-all cursor-pointer disabled:opacity-50"
                      >
                        {isDeleting ? <Loader2 className="w-3 h-3 animate-spin" /> : <RotateCcw className="w-3 h-3" />}
                        <span>Restore</span>
                      </button>
                    ) : (
                      <>
                        {/* Calculate Formula - Only show if possibleCalculate is true */}
                        {permissions.possibleCalculate && (
                          <button
                            type="button"
                            onClick={() => onCalculate(report.reportId)}
                            disabled={calculatingId === report.reportId || isSaving}
                            title="Calculate formula"
                            className="p-1 bg-white hover:bg-slate-100 border border-slate-200 text-slate-600 hover:text-indigo-600 rounded-md transition-colors cursor-pointer disabled:opacity-50"
                          >
                            {calculatingId === report.reportId ? (
                              <Loader2 className="w-3 h-3 animate-spin text-indigo-600" />
                            ) : (
                              <Calculator className="w-3 h-3" />
                            )}
                          </button>
                        )}

                        {/* Upload Order to Analyzer (UPLOADORDER) - Only show if LIS features & possibleUpload are enabled */}
                        {isFeatureEnabled('lisFeatures') && permissions.possibleUpload && (
                          <button
                            type="button"
                            onClick={() => onUploadOrder && onUploadOrder(report)}
                            disabled={uploadingId === report.reportId || isSaving || isDeleting}
                            title="Upload Order to Analyzer Equipment (UPLOADORDER)"
                            className="p-1 bg-white hover:bg-sky-50 border border-slate-200 hover:border-sky-300 text-sky-600 rounded-md transition-colors cursor-pointer disabled:opacity-50"
                          >
                            {uploadingId === report.reportId ? (
                              <Loader2 className="w-3 h-3 animate-spin text-sky-600" />
                            ) : (
                              <Upload className="w-3 h-3" />
                            )}
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => onDeleteReport && onDeleteReport(report)}
                          disabled={isDeleting}
                          title="Delete test parameter"
                          className="p-1 bg-white hover:bg-rose-50 border border-slate-200 hover:border-rose-300 text-slate-400 hover:text-rose-600 rounded-md transition-colors cursor-pointer disabled:opacity-50"
                        >
                          {isDeleting ? <Loader2 className="w-3 h-3 animate-spin" /> : <Trash2 className="w-3 h-3" />}
                        </button>

                        {/* Save Result - Only show if possibleEntry is true */}
                        {permissions.possibleEntry && (
                          <button
                            type="button"
                            onClick={() => onSaveSingle(report)}
                            disabled={isSaving}
                            title="Save result"
                            className={`p-1 px-1.5 font-bold text-sm rounded-md shadow-2xs transition-all cursor-pointer ${
                              hasUnsavedVal
                                ? 'bg-emerald-600 hover:bg-emerald-700 text-white active:scale-95'
                                : 'bg-indigo-600 hover:bg-indigo-700 text-white'
                            } disabled:opacity-50`}
                          >
                            {isSaving ? <Loader2 className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3" />}
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Right Vertical Ribbon (e.g. RECEIVED / ENTERED / VERIFIED / APPROVED) */}
            <div
              className={`w-7 sm:w-8 flex flex-col items-center justify-center shrink-0 select-none py-2 px-1 text-white ${
                phase.phaseId === 'APPROVED'
                  ? 'bg-emerald-700'
                  : phase.phaseId === 'VERIFIED'
                  ? 'bg-indigo-700'
                  : phase.phaseId === 'ENTERED'
                  ? 'bg-amber-600'
                  : 'bg-[#15803d]'
              }`}
            >
              <span className="text-xs font-black uppercase tracking-widest [writing-mode:vertical-rl] rotate-180">
                {phase.shortLabel || 'RECEIVED'}
              </span>
            </div>
          </div>
        );
  };

  return (
    <div data-lenis-prevent="true" className="space-y-3 w-full">
      {groupedSections.map((section) => {
        const hasSubSections = section.kind === 'PACKAGE' && Array.isArray(section.subSections) && section.subSections.length > 0;
        return (
          <div key={section.key} className="space-y-2">
            {renderSectionBanner(section.kind, section.label, section.reports.length, false)}
            {hasSubSections ? (
              <div className="pl-3 border-l-2 border-emerald-300 space-y-2.5">
                {section.subSections.map((sub) => (
                  <div key={sub.key} className="space-y-2">
                    {renderSectionBanner(sub.kind, sub.label, sub.reports.length, true)}
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5 w-full">
                      {sub.reports.map((report, idx) =>
                        renderReportCard(report, idx, sub.kind === 'PROFILE' ? sub : section)
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5 w-full">
                {section.reports.map((report, idx) => renderReportCard(report, idx, section))}
              </div>
            )}
          </div>
        );
      })}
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
