import React, { useEffect, useRef, useState } from 'react';
import api, { triggerForceLogout } from '../../services/api.js';
import { isFeatureEnabled } from '../../config/labConfig.js';

const IDLE_LIMIT_SEC = 5 * 60; // 5 minutes (300 seconds)
const MIN_HEARTBEAT_GAP_MS = 10 * 1000;

const formatHeartbeatCountdown = (totalSeconds) => {
  const safe = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const mins = String(Math.floor(safe / 60)).padStart(2, '0');
  const secs = String(safe % 60).padStart(2, '0');
  return `${mins}:${secs}`;
};

export default function SessionHeartbeatTimer() {
  const [remainingSec, setRemainingSec] = useState(IDLE_LIMIT_SEC);
  const deadlineRef = useRef(0);
  const isSendingRef = useRef(false);
  const isStoppedRef = useRef(false);
  const lastSentAtRef = useRef(0);

  const showBadge = isFeatureEnabled('showHeartbeatTimer');

  useEffect(() => {
    isStoppedRef.current = false;
    deadlineRef.current = Date.now() + IDLE_LIMIT_SEC * 1000;

    const resetTimer = () => {
      if (isStoppedRef.current) return;
      deadlineRef.current = Date.now() + IDLE_LIMIT_SEC * 1000;
      setRemainingSec(IDLE_LIMIT_SEC);
    };

    window.resetAwsSessionTimer = resetTimer;

    const triggerFrontendHeartbeat = async () => {
      if (isSendingRef.current || isStoppedRef.current) return;
      const now = Date.now();
      if (now - lastSentAtRef.current < MIN_HEARTBEAT_GAP_MS) return;

      isSendingRef.current = true;
      lastSentAtRef.current = now;

      try {
        // Calls partner backend proxy (never AWS directly)
        const res = await api.post('/session/heartbeat');
        const data = res?.data;
        const code = String(data?.StatusCode ?? '');
        if (code === '1140' || code === '1150' || res?.status === 401 || data?.isSessionExpired === true) {
          isStoppedRef.current = true;
          triggerForceLogout(data?.Message || 'Session expired. Please login again.');
          return;
        }
      } catch (err) {
        const status = err?.response?.status;
        const errCode = String(err?.response?.data?.StatusCode ?? '');
        if (status === 401 || errCode === '1140' || errCode === '1150' || err?.isAuthCleared) {
          isStoppedRef.current = true;
          triggerForceLogout(err?.response?.data?.Message || 'Session expired. Please login again.');
          return;
        }
        // Network hiccup: silently retry on next 5-minute cycle
      } finally {
        isSendingRef.current = false;
        if (!isStoppedRef.current) {
          resetTimer();
        }
      }
    };

    // 1-second countdown ticker (typing/scrolling intentionally does NOT reset this)
    const intervalId = setInterval(() => {
      if (isStoppedRef.current) return;
      const secsLeft = Math.max(0, Math.ceil((deadlineRef.current - Date.now()) / 1000));
      if (secsLeft <= 0 && !isSendingRef.current) {
        deadlineRef.current = Date.now() + IDLE_LIMIT_SEC * 1000;
        setRemainingSec(IDLE_LIMIT_SEC);
        triggerFrontendHeartbeat();
      } else {
        setRemainingSec(secsLeft);
      }
    }, 1000);

    return () => {
      clearInterval(intervalId);
      if (window.resetAwsSessionTimer === resetTimer) {
        delete window.resetAwsSessionTimer;
      }
    };
  }, []);

  return (
    <div
      id="heartbeat-debug-timer"
      style={{ display: showBadge ? undefined : 'none' }}
      title="Time remaining before automatic AWS session heartbeat"
      className="fixed bottom-2 right-3 bg-slate-900/95 text-sky-400 px-2.5 py-1 rounded text-xs font-mono z-[9999] shadow-lg border border-slate-700/80 select-none pointer-events-none"
    >
      {`Session Heartbeat in: ${formatHeartbeatCountdown(remainingSec)}`}
    </div>
  );
}
