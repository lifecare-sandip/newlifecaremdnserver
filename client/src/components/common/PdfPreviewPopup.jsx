import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  X,
  Printer,
  Download,
  ExternalLink,
  RefreshCw,
  FileText,
  AlertCircle,
  Edit,
} from 'lucide-react';
import {
  normalizePatientId,
  extractDirectReportPdfUrl,
  extractDirectBillingPdfUrl,
  resolveDirectPdfUrl,
  getReportPdfUrl,
  getBillingPdfUrl,
  openReportPdf,
  openBillingPdf,
} from '../../services/api';

/**
 * Shared direct-URL PDF popup for both Diagnostic Reports and Patient Bills / Invoices.
 * Defaults to Without Header (addHeader=false) and lets the user toggle header mode live.
 */
export default function PdfPreviewPopup({
  isOpen,
  onClose,
  kind = 'bill', // 'bill' | 'report'
  patientId,
  patientName = '',
  patient = null,
  directUrl = '',
  addHeader = false,
  onOpenEditBill,
}) {
  const isReport = kind === 'report';
  const cleanPid = normalizePatientId(patientId || patient?.patientId || patient?.slNo || patient?.id);
  const displayName = patientName || patient?.name || '';
  const [activeAddHeader, setActiveAddHeader] = useState(Boolean(addHeader));

  useEffect(() => {
    if (isOpen) {
      setActiveAddHeader(Boolean(addHeader));
    }
  }, [isOpen, addHeader]);

  const getImmediateUrl = useCallback(() => {
    const source = patient || cleanPid;
    if (isReport) {
      return extractDirectReportPdfUrl(source, { addHeader: activeAddHeader, targetUrl: directUrl });
    }
    return extractDirectBillingPdfUrl(source, { addHeader: activeAddHeader, targetUrl: directUrl });
  }, [isReport, patient, cleanPid, activeAddHeader, directUrl]);

  const [pdfUrl, setPdfUrl] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const iframeRef = useRef(null);

  const loadPdfUrl = useCallback(
    async (forceFetch = false) => {
      if (!isOpen || !cleanPid) return;
      setError('');

      if (!forceFetch) {
        const immediate = getImmediateUrl();
        if (immediate) {
          setPdfUrl(immediate);
          setLoading(true);
          return;
        }
      }

      setLoading(true);
      try {
        const url = await resolveDirectPdfUrl(isReport ? 'report' : 'bill', patient || cleanPid, {
          addHeader: activeAddHeader,
          directUrl: forceFetch ? '' : directUrl,
          forceFetch,
        });
        if (!url) {
          throw new Error(isReport ? 'Report PDF not generated yet on server' : 'Bill PDF not available yet');
        }
        setPdfUrl(url);
      } catch (err) {
        setLoading(false);
        setError(err.response?.data?.Message || err.message || 'Unable to load PDF preview');
      }
    },
    [isOpen, cleanPid, getImmediateUrl, isReport, patient, activeAddHeader, directUrl]
  );

  useEffect(() => {
    if (isOpen && cleanPid) {
      loadPdfUrl(false);
    } else if (!isOpen) {
      setPdfUrl('');
      setError('');
    }
  }, [isOpen, cleanPid, loadPdfUrl]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleOpenExternal = () => {
    if (pdfUrl) {
      window.open(pdfUrl, '_blank', 'noopener,noreferrer');
      return;
    }
    if (isReport) {
      openReportPdf(patient || cleanPid, { addHeader: activeAddHeader, targetUrl: directUrl });
    } else {
      openBillingPdf(patient || cleanPid, { addHeader: activeAddHeader, targetUrl: directUrl });
    }
  };

  const handleDownload = () => {
    if (pdfUrl && /^https?:\/\//i.test(pdfUrl)) {
      const dlUrl = pdfUrl.includes('preview=true')
        ? pdfUrl.replace('preview=true', 'preview=false')
        : `${pdfUrl}${pdfUrl.includes('?') ? '&' : '?'}preview=false`;
      window.open(dlUrl, '_blank', 'noopener,noreferrer');
      return;
    }
    if (!cleanPid) return;
    const fallbackDl = isReport
      ? getReportPdfUrl(cleanPid, { addHeader: activeAddHeader, download: true })
      : getBillingPdfUrl(cleanPid, { addHeader: activeAddHeader, download: true });
    window.open(fallbackDl, '_blank', 'noopener,noreferrer');
  };

  const handlePrint = () => {
    if (iframeRef.current) {
      try {
        iframeRef.current.contentWindow?.focus();
        iframeRef.current.contentWindow?.print();
        return;
      } catch {
        // Cross-origin frame print falls back to opening direct URL
      }
    }
    handleOpenExternal();
  };

  return (
    <div
      data-lenis-prevent="true"
      onClick={onClose}
      className="fixed inset-0 z-50 overflow-hidden bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 animate-in fade-in duration-150"
    >
      <div
        data-lenis-prevent="true"
        className="bg-white rounded-2xl shadow-2xl border border-slate-700/50 w-full max-w-5xl h-[min(92vh,900px)] flex flex-col my-auto overflow-hidden relative animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Minimal Dark Header Bar */}
        <div className="flex items-center justify-between px-4 sm:px-5 py-3 bg-slate-900 text-white shrink-0 border-b border-slate-800 gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${
                isReport
                  ? 'bg-teal-500/20 border-teal-500/30 text-teal-400'
                  : 'bg-amber-500/20 border-amber-500/30 text-amber-400'
              }`}
            >
              <FileText className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-bold text-white truncate">
                {isReport ? 'Report Preview' : 'Bill Preview'}
              </h3>
              {displayName && (
                <span
                  className={`text-xs font-bold px-2 py-0.5 rounded border truncate max-w-[240px] ${
                    isReport
                      ? 'bg-teal-500/20 text-teal-300 border-teal-500/30'
                      : 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                  }`}
                >
                  {displayName}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <div className="inline-flex items-center rounded-lg bg-slate-800 border border-slate-700 p-0.5 mr-1">
              <button
                type="button"
                onClick={() => setActiveAddHeader(false)}
                className={`px-2 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                  !activeAddHeader
                    ? isReport
                      ? 'bg-teal-600 text-white'
                      : 'bg-amber-500 text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
                title="Without Header (addHeader=false)"
              >
                No Header
              </button>
              <button
                type="button"
                onClick={() => setActiveAddHeader(true)}
                className={`px-2 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                  activeAddHeader
                    ? isReport
                      ? 'bg-teal-600 text-white'
                      : 'bg-amber-500 text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
                title="With Header (addHeader=true)"
              >
                With Header
              </button>
            </div>

            {!isReport && onOpenEditBill && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenEditBill(cleanPid);
                }}
                className="p-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 active:scale-95 rounded-lg transition-all cursor-pointer shadow-xs flex items-center justify-center"
                title="Edit Bill Particulars"
                aria-label="Edit Bill"
              >
                <Edit className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              onClick={() => loadPdfUrl(true)}
              className="p-2 text-xs font-medium text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-lg border border-slate-700 transition-colors cursor-pointer flex items-center justify-center"
              title="Refresh Direct PDF"
              aria-label="Refresh"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-teal-400' : ''}`} />
            </button>

            <button
              type="button"
              onClick={handleOpenExternal}
              className="p-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 active:scale-95 rounded-lg transition-all cursor-pointer shadow-xs flex items-center justify-center"
              title="Open in New Tab"
              aria-label="Open in New Tab"
            >
              <ExternalLink className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={handleDownload}
              className="p-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 active:scale-95 rounded-lg transition-all cursor-pointer shadow-xs flex items-center justify-center"
              title="Download PDF"
              aria-label="Download PDF"
            >
              <Download className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className={`p-2 text-xs font-bold text-white active:scale-95 rounded-lg transition-all cursor-pointer shadow-xs flex items-center justify-center ${
                isReport ? 'bg-teal-600 hover:bg-teal-700' : 'bg-amber-500 hover:bg-amber-600'
              }`}
              title={isReport ? 'Print Report' : 'Print Bill'}
              aria-label="Print"
            >
              <Printer className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors cursor-pointer ml-1"
              title="Close (Esc)"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Popup Body */}
        <div className="flex-1 w-full bg-slate-100 relative min-h-0">
          {loading && !error && (
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-slate-50/90 backdrop-blur-xs">
              <RefreshCw className={`w-7 h-7 animate-spin mb-2.5 ${isReport ? 'text-teal-500' : 'text-amber-500'}`} />
              <span className="text-xs font-semibold text-slate-700">
                Opening direct {isReport ? 'report' : 'bill'} PDF...
              </span>
            </div>
          )}

          {error ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-white">
              <div className="w-12 h-12 rounded-full bg-rose-100 flex items-center justify-center text-rose-600 mb-3">
                <AlertCircle className="w-6 h-6" />
              </div>
              <h3 className="text-sm font-bold text-slate-900 mb-1">
                Unable to Preview {isReport ? 'Report' : 'Bill'}
              </h3>
              <p className="text-xs text-slate-500 max-w-md mb-4">{error}</p>
              <button
                type="button"
                onClick={handleOpenExternal}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold shadow-xs cursor-pointer"
              >
                Open Directly in New Tab
              </button>
            </div>
          ) : pdfUrl ? (
            <iframe
              key={pdfUrl}
              ref={iframeRef}
              src={pdfUrl}
              onLoad={() => setLoading(false)}
              onError={() => {
                setLoading(false);
                setError('Unable to embed preview inline. Click below to open directly in a new tab.');
              }}
              title={`${isReport ? 'Report' : 'Bill'} Preview - ${cleanPid}`}
              className="w-full h-full border-0 bg-white"
            />
          ) : null}
        </div>
      </div>
    </div>
  );
}
