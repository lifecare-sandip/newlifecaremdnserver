import React, { useState, useRef, useEffect, useCallback } from 'react';
import Modal from '../common/Modal.jsx';
import { Printer, CheckCircle2, Zap, Loader2 } from 'lucide-react';

const PRINT_INTERVAL_MS = 2000;

export default function BarcodeModal({ isOpen, onClose, patient, barcodeUrls = [] }) {
  const [printStatus, setPrintStatus] = useState('');
  const [activeUrlIndex, setActiveUrlIndex] = useState(null);
  const [isBatchPrinting, setIsBatchPrinting] = useState(false);
  const printFrameRef = useRef(null);
  const timersRef = useRef([]);

  const clearScheduledTimers = useCallback(() => {
    timersRef.current.forEach((id) => clearTimeout(id));
    timersRef.current = [];
  }, []);

  useEffect(() => {
    if (!isOpen) {
      clearScheduledTimers();
      setIsBatchPrinting(false);
      setActiveUrlIndex(null);
      setPrintStatus('');
    }
    return () => {
      clearScheduledTimers();
    };
  }, [isOpen, clearScheduledTimers]);

  if (!patient) return null;
  const barcodeValue = patient.slNo || patient.barcode || '-';

  // Gather URLs from prop or patient object
  const urls = Array.isArray(barcodeUrls) && barcodeUrls.length > 0
    ? barcodeUrls
    : (Array.isArray(patient?.printBarCodeUrls) ? patient.printBarCodeUrls : []);

  /**
   * Invokes the desktop thermal printer protocol (lisprint://) silently
   * using a hidden <iframe> so React is never reloaded or navigated away.
   */
  const dispatchProtocolUrl = (protocolUrl, index = null) => {
    if (!protocolUrl) return;

    if (index !== null) {
      setActiveUrlIndex(index);
    }

    try {
      const iframe = document.createElement('iframe');
      iframe.style.display = 'none';
      iframe.src = protocolUrl;
      document.body.appendChild(iframe);

      const cleanupTimer = setTimeout(() => {
        if (document.body.contains(iframe)) {
          document.body.removeChild(iframe);
        }
      }, 2500);
      timersRef.current.push(cleanupTimer);
    } catch {
      if (printFrameRef.current) {
        printFrameRef.current.src = protocolUrl;
      } else {
        window.location.href = protocolUrl;
      }
    }
  };

  /**
   * Single label click handler
   */
  const triggerProtocol = (protocolUrl, index = null) => {
    if (!protocolUrl) return;
    clearScheduledTimers();
    setIsBatchPrinting(false);
    setPrintStatus('Sending to printer...');
    dispatchProtocolUrl(protocolUrl, index);

    const sentTimer = setTimeout(() => {
      setPrintStatus('✓ Sent to printer');
      const resetTimer = setTimeout(() => {
        setPrintStatus('');
        setActiveUrlIndex(null);
      }, 2500);
      timersRef.current.push(resetTimer);
    }, 400);
    timersRef.current.push(sentTimer);
  };

  /**
   * Dispatches all barcodes sequentially at a strict 2-second interval
   * so the thermal label printer finishes each job cleanly.
   */
  const handlePrintAllBarcodes = () => {
    if (!urls.length || isBatchPrinting) return;
    clearScheduledTimers();
    setIsBatchPrinting(true);

    urls.forEach((url, i) => {
      const t = setTimeout(() => {
        const currentLabel = i + 1;
        const isLast = currentLabel === urls.length;
        setPrintStatus(
          isLast
            ? `Sending label ${currentLabel} of ${urls.length} to printer...`
            : `Sending label ${currentLabel} of ${urls.length} (next in 2s)...`
        );
        dispatchProtocolUrl(url, i);

        if (isLast) {
          const doneTimer = setTimeout(() => {
            setIsBatchPrinting(false);
            setActiveUrlIndex(null);
            setPrintStatus(`✓ Sent all ${urls.length} labels to printer`);
            const resetTimer = setTimeout(() => {
              setPrintStatus('');
            }, 3000);
            timersRef.current.push(resetTimer);
          }, 500);
          timersRef.current.push(doneTimer);
        }
      }, i * PRINT_INTERVAL_MS);

      timersRef.current.push(t);
    });
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Print Barcode" maxWidth="max-w-md">
      <div className="space-y-4 text-xs">
        {/* Simple Patient & Barcode Info */}
        <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-slate-500 font-semibold">Patient:</span>
            <span className="font-bold text-slate-800 truncate">
              {patient.title ? `${patient.title} ` : ''}{patient.name}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-500 font-semibold">Barcode:</span>
            <span className="font-mono font-bold text-slate-900 bg-white px-2 py-0.5 rounded border border-slate-200">
              #{barcodeValue}
            </span>
          </div>
        </div>

        {/* Print Action Buttons */}
        {urls.length > 0 ? (
          <div className="space-y-2">
            {urls.length === 1 ? (
              <button
                type="button"
                onClick={() => triggerProtocol(urls[0], 0)}
                className={`w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl font-bold text-sm shadow-xs transition-all cursor-pointer ${
                  activeUrlIndex === 0
                    ? 'bg-purple-800 text-white ring-2 ring-purple-400'
                    : 'bg-purple-700 hover:bg-purple-800 active:scale-98 text-white'
                }`}
              >
                <Printer className="w-4 h-4 shrink-0" />
                <span>Print Barcode</span>
              </button>
            ) : (
              <div className="space-y-2">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {urls.map((url, idx) => {
                    const isPrintingThis = activeUrlIndex === idx;
                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={isBatchPrinting}
                        onClick={() => triggerProtocol(url, idx)}
                        className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl font-bold text-xs shadow-xs transition-all ${
                          isPrintingThis
                            ? 'bg-purple-700 text-white ring-2 ring-purple-400 cursor-pointer'
                            : isBatchPrinting
                            ? 'bg-slate-50 text-slate-400 border border-slate-200 cursor-not-allowed'
                            : 'bg-white hover:bg-purple-50 text-purple-900 border border-purple-300 cursor-pointer'
                        }`}
                      >
                        <Printer className={`w-3.5 h-3.5 shrink-0 ${isPrintingThis ? 'text-white' : 'text-purple-600'}`} />
                        <span>Print Barcode {idx + 1}</span>
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  disabled={isBatchPrinting}
                  onClick={handlePrintAllBarcodes}
                  className={`w-full flex items-center justify-center gap-2 px-4 py-2.5 text-white font-bold text-xs rounded-xl shadow-xs transition-all ${
                    isBatchPrinting
                      ? 'bg-purple-600/80 cursor-not-allowed'
                      : 'bg-purple-700 hover:bg-purple-800 active:scale-98 cursor-pointer'
                  }`}
                >
                  {isBatchPrinting ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-200" />
                  ) : (
                    <Zap className="w-3.5 h-3.5 text-amber-300" />
                  )}
                  <span>
                    {isBatchPrinting
                      ? `Printing All (${urls.length}) • 2s Interval...`
                      : `Print All Barcodes (${urls.length})`}
                  </span>
                </button>
              </div>
            )}

            {/* Status Feedback */}
            {printStatus && (
              <div className="flex items-center justify-center gap-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 py-2 px-3 rounded-xl animate-in fade-in">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{printStatus}</span>
              </div>
            )}
          </div>
        ) : (
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-center text-slate-500 text-xs">
            No barcode URL available for this patient.
          </div>
        )}

        {/* Hidden Fallback Iframe for OS Protocol Trigger */}
        <iframe
          ref={printFrameRef}
          title="LIS Barcode Trigger"
          className="hidden"
          style={{ display: 'none' }}
        />

        {/* Modal Footer */}
        <div className="flex items-center justify-end pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 border border-slate-300 rounded-xl text-slate-700 font-semibold hover:bg-slate-50 transition-colors cursor-pointer text-xs"
          >
            Close
          </button>
        </div>
      </div>
    </Modal>
  );
}
