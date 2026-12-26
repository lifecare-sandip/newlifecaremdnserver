import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';

const rootEl = document.getElementById('root');

const renderFatalConfigError = (err) => {
  const message = err?.message || String(err || 'Unknown configuration error');
  console.error(message, err);
  if (!rootEl) return;
  rootEl.innerHTML = `
    <div style="min-height:100vh;display:flex;align-items:center;justify-content:center;background:#fef2f2;padding:24px;font-family:system-ui,-apple-system,sans-serif;">
      <div style="max-width:600px;width:100%;background:#ffffff;border:2px solid #ef4444;border-radius:16px;padding:24px;box-shadow:0 10px 25px rgba(239,68,68,0.15);">
        <h1 style="margin:0 0 8px 0;font-size:18px;font-weight:800;color:#991b1b;">Configuration Error (No Fallback Active)</h1>
        <p style="margin:0 0 12px 0;font-size:13px;color:#475569;">The application stopped because required lab configuration failed to load:</p>
        <pre style="margin:0;padding:12px;background:#fff1f2;border:1px solid #fecdd3;border-radius:10px;color:#881337;font-size:12px;white-space:pre-wrap;word-break:break-word;">${message.replace(/[<>&]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c]))}</pre>
      </div>
    </div>
  `;
};

import('./App.jsx')
  .then(({ default: App }) => {
    createRoot(rootEl).render(
      <StrictMode>
        <App />
      </StrictMode>
    );
  })
  .catch(renderFatalConfigError);
