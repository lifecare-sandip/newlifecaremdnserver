import axios from 'axios';
import { LAB_CONFIG } from '../config/labConfig.js';

// Helper to reliably get the API base URL across localhost and production (driven by lab.config.json or VITE_API_BASE_URL)
export const getApiBaseUrl = () => {
  const envUrl = import.meta.env.VITE_API_BASE_URL;
  const isLocalhost =
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

  if (isLocalhost) {
    // Allow lab.config.json localPort to switch local backend cleanly; fall back to VITE_API_BASE_URL if set
    if (LAB_CONFIG.localApiBaseUrl) {
      return LAB_CONFIG.localApiBaseUrl;
    }
    if (envUrl && typeof envUrl === 'string' && envUrl.trim()) {
      return envUrl.trim().replace(/\/+$/, '');
    }
    return 'http://localhost:5001';
  }

  if (LAB_CONFIG.apiBaseUrl) {
    return LAB_CONFIG.apiBaseUrl;
  }
  if (envUrl && typeof envUrl === 'string' && envUrl.trim()) {
    return envUrl.trim().replace(/\/+$/, '');
  }
  return 'https://newlifecaremdnserver.onrender.com';
};

export const API_BASE_URL = getApiBaseUrl();

const api = axios.create({
  baseURL: `${API_BASE_URL}/api`,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 20000,
});

/**
 * Ensures a PDF URL has preview=true attached so the browser renders it inline in a new tab
 * rather than downloading it or buffering.
 */
export const ensurePreviewUrl = (url) => {
  if (!url) return '';
  let res = String(url).trim();
  if (!res) return '';
  if (res.includes('preview=false')) {
    return res.replace('preview=false', 'preview=true');
  }
  if (!res.includes('preview=true')) {
    const sep = res.includes('?') ? '&' : '?';
    return `${res}${sep}preview=true`;
  }
  return res;
};

export const normalizePatientId = (raw) => {
  const rawPid = String(raw || '').trim();
  if (!rawPid) return '';
  return rawPid.toUpperCase().startsWith('P')
    ? `P${rawPid.replace(/^P+/i, '')}`
    : `P${rawPid}`;
};

export const extractDirectReportPdfUrl = (patientIdOrObj, { addHeader = true, targetUrl = '' } = {}) => {
  const wantsHeader = addHeader !== false;
  let target = targetUrl || '';
  if (!target && patientIdOrObj && typeof patientIdOrObj === 'object') {
    target = (wantsHeader
      ? (patientIdOrObj.printPDFUrlWithHeader || patientIdOrObj.printPDFUrl)
      : (patientIdOrObj.printPDFUrlWithoutHeader || patientIdOrObj.printPDFUrl))
      || patientIdOrObj.reportUrl
      || patientIdOrObj.url
      || '';
  }
  if (!target) return '';
  let directUrl = ensurePreviewUrl(target);
  if (wantsHeader) {
    directUrl = directUrl.replace('addHeader=false', 'addHeader=true');
  } else {
    directUrl = directUrl.replace('addHeader=true', 'addHeader=false');
  }
  return directUrl;
};

export const extractDirectBillingPdfUrl = (patientIdOrObj, { targetUrl = '' } = {}) => {
  let target = targetUrl || '';
  if (!target && patientIdOrObj && typeof patientIdOrObj === 'object') {
    target = patientIdOrObj.billUrl
      || patientIdOrObj.invoiceUrl
      || patientIdOrObj.bill?.billUrl
      || patientIdOrObj.bill?.url
      || patientIdOrObj.url
      || '';
  }
  return target ? ensurePreviewUrl(target) : '';
};

/**
 * Resolves the direct upstream PDF URL immediately when available on the patient object,
 * or fetches it via JSON without using stale cache.
 */
export const resolveDirectPdfUrl = async (kind, patientIdOrObj, { addHeader = true, directUrl = '', forceFetch = false } = {}) => {
  const cleanPid = typeof patientIdOrObj === 'object'
    ? normalizePatientId(patientIdOrObj?.patientId || patientIdOrObj?.slNo || patientIdOrObj?.id)
    : normalizePatientId(patientIdOrObj);

  if (!forceFetch) {
    const immediate = kind === 'bill'
      ? extractDirectBillingPdfUrl(patientIdOrObj, { targetUrl: directUrl })
      : extractDirectReportPdfUrl(patientIdOrObj, { addHeader, targetUrl: directUrl });
    if (immediate) return immediate;
  }

  if (!cleanPid) return '';

  const endpoint = kind === 'bill' ? '/billing/pdf' : '/reports/pdf';
  const params = kind === 'bill'
    ? { patientId: cleanPid, preview: 'true', json: 'true' }
    : { patientId: cleanPid, addHeader: String(addHeader !== false), preview: 'true', json: 'true' };

  const res = await api.get(endpoint, { params });
  const rawUrl = kind === 'bill'
    ? (res.data?.url || res.data?.billUrl || '')
    : (res.data?.url || res.data?.printPDFUrl || '');

  if (rawUrl) {
    return kind === 'bill'
      ? ensurePreviewUrl(rawUrl)
      : extractDirectReportPdfUrl(rawUrl, { addHeader, targetUrl: rawUrl });
  }

  return kind === 'bill'
    ? getBillingPdfUrl(cleanPid, { preview: true })
    : getReportPdfUrl(cleanPid, { addHeader: addHeader !== false, preview: true });
};

/**
 * Constructs the fully-qualified URL for the official diagnostic report PDF endpoint.
 */
export const getReportPdfUrl = (patientId, { addHeader = true, download = false, preview = true } = {}) => {
  if (!patientId) return '';
  const cleanPid = normalizePatientId(patientId);
  const token = (typeof localStorage !== 'undefined' && (localStorage.getItem('lis_auth_token') || localStorage.getItem('token'))) || '';
  const base = getApiBaseUrl();
  const params = new URLSearchParams();
  if (cleanPid) params.append('patientId', cleanPid);
  params.append('addHeader', String(addHeader !== false));
  if (download) {
    params.append('download', 'true');
  } else if (preview) {
    params.append('preview', 'true');
  }
  if (token) params.append('token', token);
  return `${base}/api/reports/pdf?${params.toString()}`;
};

/**
 * Constructs the fully-qualified URL for the official billing/invoice PDF endpoint.
 */
export const getBillingPdfUrl = (patientId, { download = false, preview = true } = {}) => {
  if (!patientId) return '';
  const cleanPid = normalizePatientId(patientId);
  const token = (typeof localStorage !== 'undefined' && (localStorage.getItem('lis_auth_token') || localStorage.getItem('token'))) || '';
  const base = getApiBaseUrl();
  const params = new URLSearchParams();
  if (cleanPid) params.append('patientId', cleanPid);
  if (download) {
    params.append('download', 'true');
  } else if (preview) {
    params.append('preview', 'true');
  }
  if (token) params.append('token', token);
  return `${base}/api/billing/pdf?${params.toString()}`;
};

/**
 * Opens the official AWS report PDF in a new tab directly.
 * Appends &preview=true so the browser opens and previews the PDF instantly without downloading or caching.
 * If target URL comes in the API response, redirects directly to it in a new tab.
 */
export const openReportPdf = (patientIdOrObj, options = {}) => {
  const wantsHeader = options?.addHeader !== false;
  const cleanPid = typeof patientIdOrObj === 'object'
    ? normalizePatientId(patientIdOrObj?.patientId || patientIdOrObj?.slNo || patientIdOrObj?.id)
    : normalizePatientId(patientIdOrObj);

  const directAwsUrl = extractDirectReportPdfUrl(patientIdOrObj, {
    addHeader: wantsHeader,
    targetUrl: options?.targetUrl || options?.reportUrl || options?.printPDFUrl || '',
  });

  if (directAwsUrl) {
    window.open(directAwsUrl, '_blank', 'noopener,noreferrer');
    return;
  }

  if (!cleanPid) return;

  const fallbackUrl = getReportPdfUrl(cleanPid, {
    addHeader: wantsHeader,
    preview: true,
    ...options,
  });
  window.open(fallbackUrl, '_blank', 'noopener,noreferrer');
};

/**
 * Opens the official AWS billing invoice PDF in a new tab directly.
 * Appends &preview=true so the browser opens and previews the invoice instantly without downloading or caching.
 * If target URL comes in the API response, redirects directly to it in a new tab.
 */
export const openBillingPdf = (patientIdOrObj, options = {}) => {
  const cleanPid = typeof patientIdOrObj === 'object'
    ? normalizePatientId(patientIdOrObj?.patientId || patientIdOrObj?.slNo || patientIdOrObj?.id)
    : normalizePatientId(patientIdOrObj);

  const directAwsUrl = extractDirectBillingPdfUrl(patientIdOrObj, {
    targetUrl: options?.targetUrl || options?.billUrl || options?.invoiceUrl || '',
  });

  if (directAwsUrl) {
    window.open(directAwsUrl, '_blank', 'noopener,noreferrer');
    return;
  }

  if (!cleanPid) return;

  const fallbackUrl = getBillingPdfUrl(cleanPid, { preview: true, ...options });
  window.open(fallbackUrl, '_blank', 'noopener,noreferrer');
};

// Public auth endpoints where no session ID is expected yet
const isPublicAuthRequest = (url = '') => {
  const path = String(url || '').toLowerCase();
  return (
    path.includes('/auth/login') ||
    path.includes('/auth/password/forget') ||
    path.includes('/auth/password/reset')
  );
};

// Check whether a session ID / auth token exists in browser storage or cookies
const hasStoredSessionId = () => {
  if (typeof localStorage !== 'undefined' && localStorage.getItem('lis_auth_token')) {
    return true;
  }
  if (typeof document !== 'undefined' && /(?:^|;\s*)lis_auth_token=/.test(document.cookie || '')) {
    return true;
  }
  return false;
};

// Clear stored credentials, notify AuthContext, and redirect to /login
export const triggerForceLogout = (reasonMsg = 'Session missing. Please login again.') => {
  if (typeof localStorage !== 'undefined') {
    localStorage.removeItem('lis_auth_token');
    localStorage.removeItem('lis_user');
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('lis:auth-expired', { detail: { reason: reasonMsg } })
    );
    if (window.location.pathname !== '/login') {
      window.location.href = `/login?reason=${encodeURIComponent(reasonMsg)}`;
    }
  }
};

// Request interceptor: attach middleman JWT token, or log out ONLY when no session ID exists
api.interceptors.request.use(
  (config) => {
    const token = typeof localStorage !== 'undefined' ? localStorage.getItem('lis_auth_token') : null;
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    } else if (!hasStoredSessionId()) {
      if (
        typeof window !== 'undefined' &&
        window.location.pathname !== '/login' &&
        !isPublicAuthRequest(config?.url)
      ) {
        // No session ID present (e.g. cache/cookies cleared) -> log out automatically
        triggerForceLogout('No session ID found. Please login again.');
        const authErr = new axios.Cancel('Session ID missing; redirecting to login.');
        authErr.isAuthCleared = true;
        return Promise.reject(authErr);
      }
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// In-flight GET request deduplication to prevent duplicate concurrent network calls
const inFlightGetRequests = new Map();
const originalGet = api.get.bind(api);

api.get = function (url, config = {}) {
  // If caller provides a dedicated abort signal, execute directly without coalescing
  if (config?.signal) {
    return originalGet(url, config);
  }

  // Build a stable request key based on url and serialized query parameters
  const paramKey = config?.params ? JSON.stringify(config.params) : '';
  const requestKey = `${url}?${paramKey}`;

  // If this exact GET request is already pending over the network, coalesce to same promise
  if (inFlightGetRequests.has(requestKey)) {
    return inFlightGetRequests.get(requestKey);
  }

  const promise = originalGet(url, config).finally(() => {
    inFlightGetRequests.delete(requestKey);
  });

  inFlightGetRequests.set(requestKey, promise);
  return promise;
};

// Detect if server or upstream response indicates missing/expired session (1140, 1150, 401, No Such Session)
const isSessionTimeout = (data) => {
  if (!data) return false;
  if (typeof data === 'object') {
    const code = String(data.StatusCode ?? data.statusCode ?? data.code ?? '');
    const msg = String(data.Message ?? data.message ?? '').toLowerCase();
    return (
      code === '1140' ||
      code === '1150' ||
      code === '401' ||
      data.isSessionExpired === true ||
      msg.includes('no such session') ||
      msg.includes('session invalid') ||
      msg.includes('session expired') ||
      msg.includes('auto logout')
    );
  }
  if (typeof data === 'string') {
    try {
      return isSessionTimeout(JSON.parse(data));
    } catch {
      return /no such session|1140|1150/i.test(data);
    }
  }
  return false;
};

// Response interceptor: log out automatically if session ID is missing OR server/upstream returns 1140/1150/401
api.interceptors.response.use(
  (response) => {
    if (
      !isPublicAuthRequest(response.config?.url) &&
      (!hasStoredSessionId() || isSessionTimeout(response.data))
    ) {
      const reasonMsg = response.data?.Message || 'Session expired or not found. Please login again.';
      console.warn('[API] Missing or invalid session (1140/no session). Redirecting to login.');
      triggerForceLogout(reasonMsg);
    }
    return response;
  },
  (error) => {
    const isPublic = isPublicAuthRequest(error.config?.url);
    const isUnauthorized = error.response?.status === 401;
    const isTimeout = isSessionTimeout(error.response?.data);

    if (!isPublic && (!hasStoredSessionId() || isUnauthorized || isTimeout)) {
      const reasonMsg =
        error.response?.data?.Message ||
        'Session expired or not found. Please login again.';
      console.warn('[API] Missing/expired session (401/1140). Redirecting to login.');
      triggerForceLogout(reasonMsg);
    } else {
      // Non-auth errors (500, 400, 404, 8887 rate limit, network error) - preserve session
      console.warn('[API] Server or network error (session preserved):', {
        status: error.response?.status,
        url: error.config?.url,
        message: error.message,
      });
    }
    return Promise.reject(error);
  }
);

export default api;
