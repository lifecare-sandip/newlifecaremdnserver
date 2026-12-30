import React, { useState } from 'react';
import { Tag, Loader2, X, CheckCircle, AlertCircle } from 'lucide-react';
import api from '../../services/api.js';
import { isFeatureEnabled } from '../../config/labConfig.js';

/**
 * Reusable Coupon Code section toggled strictly by client/lab.config.json -> enableCoupon.
 * Matches LIS System Coupon Code API Spec:
 * - BILLCOUPONADD (patientId, couponCode max 20 chars)
 * - BILLCOUPONREMOVE (patientId)
 */
export default function CouponCodeControl({
  patientId,
  currentCoupon = '',
  onUpdated,
  compact = false,
}) {
  const [couponInput, setCouponInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  if (!isFeatureEnabled('enableCoupon')) {
    return null;
  }

  const activeCoupon = String(currentCoupon || '').trim();
  const cleanPid = String(patientId || '').trim();

  const handleApply = async () => {
    const code = couponInput.trim();
    if (!code) {
      setError('Enter a coupon code.');
      return;
    }
    if (code.length > 20) {
      setError('Coupon code must be 20 characters or fewer.');
      return;
    }
    if (!cleanPid || submitting) return;

    setSubmitting(true);
    setError('');
    setSuccessMsg('');
    try {
      const res = await api.post('/billing/coupon/add', {
        patientId: cleanPid,
        couponCode: code,
      });
      if (res.data?.STATUS === 'FAILED' || (res.data?.StatusCode && String(res.data.StatusCode) !== '0000')) {
        throw new Error(res.data?.Message || 'Failed to apply coupon');
      }
      setCouponInput('');
      setSuccessMsg(res.data?.Message || 'Coupon applied');
      if (onUpdated) await onUpdated(code);
    } catch (err) {
      setError(err.response?.data?.Message || err.message || 'Failed to apply coupon');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRemove = async () => {
    if (!cleanPid || submitting) return;
    setSubmitting(true);
    setError('');
    setSuccessMsg('');
    try {
      const res = await api.post('/billing/coupon/remove', {
        patientId: cleanPid,
      });
      if (res.data?.STATUS === 'FAILED' || (res.data?.StatusCode && String(res.data.StatusCode) !== '0000')) {
        throw new Error(res.data?.Message || 'Failed to remove coupon');
      }
      setSuccessMsg(res.data?.Message || 'Coupon removed');
      if (onUpdated) await onUpdated('');
    } catch (err) {
      setError(err.response?.data?.Message || err.message || 'Failed to remove coupon');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className={`${compact ? 'pt-2 mt-2 border-t border-slate-100' : 'mt-3 pt-3 border-t border-slate-100'} space-y-1.5`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-600 uppercase tracking-wide">
          <Tag className="w-3.5 h-3.5 text-violet-600" />
          <span>Coupon Code</span>
        </span>

        {activeCoupon ? (
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-violet-50 border border-violet-200 text-violet-800 font-mono font-extrabold text-xs">
              <Tag className="w-3 h-3 text-violet-600" />
              <span>{activeCoupon}</span>
            </span>
            <button
              type="button"
              onClick={handleRemove}
              disabled={submitting}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg cursor-pointer transition-colors disabled:opacity-50"
              title="Remove applied coupon (BILLCOUPONREMOVE)"
            >
              {submitting ? <Loader2 className="w-3 h-3 animate-spin" /> : <X className="w-3 h-3" />}
              <span>Remove</span>
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-1.5 flex-1 sm:flex-initial justify-end">
            <input
              type="text"
              name="couponCode"
              maxLength={20}
              value={couponInput}
              onChange={(e) => {
                setCouponInput(e.target.value.slice(0, 20));
                setError('');
                setSuccessMsg('');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleApply();
                }
              }}
              placeholder="Enter coupon code..."
              disabled={submitting}
              className="w-40 sm:w-44 px-2.5 py-1 text-xs font-mono font-bold uppercase bg-slate-50 focus:bg-white border border-slate-300 focus:border-violet-500 rounded-lg outline-none transition-colors"
            />
            <button
              type="button"
              onClick={handleApply}
              disabled={submitting || !couponInput.trim()}
              className="inline-flex items-center gap-1 px-3 py-1 text-xs font-bold text-white bg-violet-600 hover:bg-violet-700 active:scale-95 rounded-lg shadow-2xs cursor-pointer transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {submitting ? <Loader2 className="w-3 h-3 animate-spin" /> : null}
              <span>{submitting ? 'Applying...' : 'Apply'}</span>
            </button>
          </div>
        )}
      </div>

      {error && (
        <div className="text-[11px] font-semibold text-rose-600 flex items-center gap-1">
          <AlertCircle className="w-3 h-3 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {successMsg && !error && (
        <div className="text-[11px] font-semibold text-emerald-600 flex items-center gap-1">
          <CheckCircle className="w-3 h-3 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}
    </div>
  );
}
