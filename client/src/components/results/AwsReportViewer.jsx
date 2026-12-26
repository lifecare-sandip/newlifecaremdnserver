import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Printer,
  Download,
  ExternalLink,
  RefreshCw,
  ArrowLeft,
  AlertCircle,
  FileText,
} from 'lucide-react';
import {
  normalizePatientId,
  extractDirectReportPdfUrl,
  resolveDirectPdfUrl,
  openReportPdf,
  getReportPdfUrl,
} from '../../services/api';

export default function AwsReportViewer({
  patientId,
  _patient,
  directUrl = '',
  addHeader = false,
  onBack,
  title,
  refreshKey,
}) {
  const cleanPid = normalizePatientId(patientId || _patient?.patientId || _patient?.slNo);
  const [reportPdfUrl, setReportPdfUrl] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const iframeRef = useRef(null);

  const loadDirectUrl = useCallback(
    async (forceFetch = false) => {
      if (!cleanPid) return;
      setError('');
      if (!forceFetch) {
        const immediate = extractDirectReportPdfUrl(_patient || cleanPid, { addHeader, targetUrl: directUrl });
        if (immediate) {
          setReportPdfUrl(immediate);
          setLoading(true);
          return;
        }
      }
      setLoading(true);
      try {
        const resolved = await resolveDirectPdfUrl('report', _patient || cleanPid, {
          addHeader,
          directUrl: forceFetch ? '' : directUrl,
          forceFetch,
        });
        setReportPdfUrl(resolved);
      } catch (err) {
        setLoading(false);
        setError(err.response?.data?.Message || err.message || 'Unable to load report PDF');
      }
    },
    [cleanPid, _patient, addHeader, directUrl]
  );

  useEffect(() => {
    loadDirectUrl(false);
  }, [loadDirectUrl, refreshKey]);

  const handlePrint = () => {
    if (iframeRef.current) {
      try {
        iframeRef.current.contentWindow?.focus();
        iframeRef.current.contentWindow?.print();
        return;
      } catch (e) {
        console.warn('Iframe print error:', e);
      }
    }
    if (reportPdfUrl) {
      window.open(reportPdfUrl, '_blank', 'noopener,noreferrer');
    } else {
      openReportPdf(cleanPid, { addHeader, preview: true });
    }
  };

  const handleDownload = () => {
    if (reportPdfUrl && /^https?:\/\//i.test(reportPdfUrl)) {
      const dlUrl = reportPdfUrl.includes('preview=true')
        ? reportPdfUrl.replace('preview=true', 'preview=false')
        : `${reportPdfUrl}${reportPdfUrl.includes('?') ? '&' : '?'}preview=false`;
      window.open(dlUrl, '_blank', 'noopener,noreferrer');
      return;
    }
    if (!cleanPid) return;
    window.open(getReportPdfUrl(cleanPid, { addHeader, download: true }), '_blank', 'noopener,noreferrer');
  };

  const handleOpenExternal = () => {
    if (reportPdfUrl) {
      window.open(reportPdfUrl, '_blank', 'noopener,noreferrer');
      return;
    }
    openReportPdf(_patient || cleanPid, { addHeader, targetUrl: directUrl });
  };

  return (
    <div className="flex flex-col h-[calc(100vh-140px)] min-h-[640px] w-full bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="flex flex-wrap items-center justify-between px-4 py-3 bg-slate-900 text-white shrink-0 border-b border-slate-800 gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {onBack && (
            <button
              onClick={onBack}
              className="p-1.5 text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-lg border border-slate-700 transition-colors cursor-pointer"
              title="Back to Overview"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
          <div className="flex items-center gap-2 truncate">
            <FileText className="w-4 h-4 text-teal-400 shrink-0" />
            <span className="text-xs font-bold text-white tracking-wide truncate">
              {title || 'Diagnostic Report'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={() => loadDirectUrl(true)}
            className="p-2 text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-lg border border-slate-700 transition-colors cursor-pointer"
            title="Refresh Direct Report"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-teal-400' : ''}`} />
          </button>

          <button
            onClick={handleOpenExternal}
            className="p-2 text-white bg-blue-600 hover:bg-blue-700 active:scale-95 rounded-lg transition-all cursor-pointer shadow-xs"
            title="Open in New Tab"
          >
            <ExternalLink className="w-4 h-4" />
          </button>

          <button
            onClick={handleDownload}
            className="p-2 text-white bg-emerald-600 hover:bg-emerald-700 active:scale-95 rounded-lg transition-all cursor-pointer shadow-xs"
            title="Download PDF"
          >
            <Download className="w-4 h-4" />
          </button>

          <button
            onClick={handlePrint}
            className="p-2 text-white bg-teal-500 hover:bg-teal-600 active:scale-95 rounded-lg transition-all cursor-pointer shadow-xs"
            title="Print Report"
          >
            <Printer className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="flex-1 w-full bg-slate-200/80 relative">
        {loading && !error && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-slate-50/90 backdrop-blur-xs">
            <RefreshCw className="w-8 h-8 animate-spin text-teal-500 mb-3" />
            <span className="text-sm font-semibold text-slate-800">
              Opening direct report PDF...
            </span>
          </div>
        )}

        {error ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-white">
            <div className="w-12 h-12 rounded-full bg-rose-100 flex items-center justify-center text-rose-600 mb-3">
              <AlertCircle className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-bold text-slate-900 mb-1">Unable to Preview Report</h3>
            <p className="text-xs text-slate-500 max-w-md mb-4">{error}</p>
            <button
              onClick={handleOpenExternal}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold shadow-xs cursor-pointer"
            >
              Open Directly in New Tab
            </button>
          </div>
        ) : reportPdfUrl ? (
          <iframe
            key={reportPdfUrl}
            ref={iframeRef}
            src={reportPdfUrl}
            onLoad={() => setLoading(false)}
            onError={() => {
              setLoading(false);
              setError('Unable to embed report preview inline. Click below to open directly in a new tab.');
            }}
            className="w-full h-full border-0"
            title="Diagnostic Report PDF"
          />
        ) : null}
      </div>
    </div>
  );
}
