import axios from 'axios';
import { LAB_CONFIG } from '../config/labConfig.js';

// Strictly resolve API base URL from client/lab.config.json (or explicit VITE_API_BASE_URL), throwing on missing config
export const getApiBaseUrl = () => {
  const envUrl = typeof import.meta !== 'undefined' ? import.meta.env?.VITE_API_BASE_URL : undefined;
  const isLocalhost =
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

  if (isLocalhost) {
    if (LAB_CONFIG.localApiBaseUrl) {
      return LAB_CONFIG.localApiBaseUrl;
    }
    if (envUrl && typeof envUrl === 'string' && envUrl.trim()) {
      return envUrl.trim().replace(/\/+$/, '');
    }
    throw new Error('[API] Missing localApiBaseUrl / localPort in client/lab.config.json');
  }

  if (LAB_CONFIG.apiBaseUrl) {
    return LAB_CONFIG.apiBaseUrl;
  }
  if (envUrl && typeof envUrl === 'string' && envUrl.trim()) {
    return envUrl.trim().replace(/\/+$/, '');
  }
  throw new Error('[API] Missing apiBaseUrl in client/lab.config.json');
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

export const applyHeaderQueryParam = (url, addHeader = false) => {
  if (!url) return '';
  const str = String(url).trim();
  if (!str) return '';
  const wantsHeader = addHeader === true || String(addHeader).toLowerCase() === 'true';
  if (/[?&]addHeader=(true|false)/i.test(str)) {
    return str.replace(/([?&])addHeader=(true|false)/i, `$1addHeader=${wantsHeader}`);
  }
  return `${str}${str.includes('?') ? '&' : '?'}addHeader=${wantsHeader}`;
};

export const extractDirectReportPdfUrl = (patientIdOrObj, { addHeader = false, targetUrl = '' } = {}) => {
  const wantsHeader = addHeader === true || String(addHeader).toLowerCase() === 'true';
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
  return applyHeaderQueryParam(ensurePreviewUrl(target), wantsHeader);
};

export const extractDirectBillingPdfUrl = (patientIdOrObj, { addHeader = false, targetUrl = '' } = {}) => {
  const wantsHeader = addHeader === true || String(addHeader).toLowerCase() === 'true';
  let target = targetUrl || '';
  if (!target && patientIdOrObj && typeof patientIdOrObj === 'object') {
    target = patientIdOrObj.billUrl
      || patientIdOrObj.invoiceUrl
      || patientIdOrObj.bill?.billUrl
      || patientIdOrObj.bill?.url
      || patientIdOrObj.url
      || '';
  }
  return target ? applyHeaderQueryParam(ensurePreviewUrl(target), wantsHeader) : '';
};

/**
 * Resolves the direct upstream PDF URL immediately when available on the patient object,
 * or fetches it via JSON without using stale cache.
 */
export const resolveDirectPdfUrl = async (kind, patientIdOrObj, { addHeader = false, directUrl = '', forceFetch = false } = {}) => {
  const wantsHeader = addHeader === true || String(addHeader).toLowerCase() === 'true';
  const cleanPid = typeof patientIdOrObj === 'object'
    ? normalizePatientId(patientIdOrObj?.patientId || patientIdOrObj?.slNo || patientIdOrObj?.id)
    : normalizePatientId(patientIdOrObj);

  if (!forceFetch) {
    const immediate = kind === 'bill'
      ? extractDirectBillingPdfUrl(patientIdOrObj, { addHeader: wantsHeader, targetUrl: directUrl })
      : extractDirectReportPdfUrl(patientIdOrObj, { addHeader: wantsHeader, targetUrl: directUrl });
    if (immediate) return immediate;
  }

  if (!cleanPid) return '';

  const endpoint = kind === 'bill' ? '/billing/pdf' : '/reports/pdf';
  const params = {
    patientId: cleanPid,
    addHeader: String(wantsHeader),
    preview: 'true',
    json: 'true',
  };

  const res = await api.get(endpoint, { params });
  const rawUrl = kind === 'bill'
    ? (res.data?.url || res.data?.billUrl || '')
    : (res.data?.url || res.data?.printPDFUrl || '');

  if (rawUrl) {
    return kind === 'bill'
      ? extractDirectBillingPdfUrl(rawUrl, { addHeader: wantsHeader, targetUrl: rawUrl })
      : extractDirectReportPdfUrl(rawUrl, { addHeader: wantsHeader, targetUrl: rawUrl });
  }

  return kind === 'bill'
    ? getBillingPdfUrl(cleanPid, { addHeader: wantsHeader, preview: true })
    : getReportPdfUrl(cleanPid, { addHeader: wantsHeader, preview: true });
};

/**
 * Constructs the fully-qualified URL for the official diagnostic report PDF endpoint.
 */
export const getReportPdfUrl = (patientId, { addHeader = false, download = false, preview = true } = {}) => {
  if (!patientId) return '';
  const cleanPid = normalizePatientId(patientId);
  const token = (typeof localStorage !== 'undefined' && (localStorage.getItem('lis_auth_token') || localStorage.getItem('token'))) || '';
  const base = getApiBaseUrl();
  const wantsHeader = addHeader === true || String(addHeader).toLowerCase() === 'true';
  const params = new URLSearchParams();
  if (cleanPid) params.append('patientId', cleanPid);
  params.append('addHeader', String(wantsHeader));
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
export const getBillingPdfUrl = (patientId, { addHeader = false, download = false, preview = true } = {}) => {
  if (!patientId) return '';
  const cleanPid = normalizePatientId(patientId);
  const token = (typeof localStorage !== 'undefined' && (localStorage.getItem('lis_auth_token') || localStorage.getItem('token'))) || '';
  const base = getApiBaseUrl();
  const wantsHeader = addHeader === true || String(addHeader).toLowerCase() === 'true';
  const params = new URLSearchParams();
  if (cleanPid) params.append('patientId', cleanPid);
  params.append('addHeader', String(wantsHeader));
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
 * Defaults to Without Header (addHeader=false) unless explicitly requested.
 */
export const openReportPdf = (patientIdOrObj, options = {}) => {
  const wantsHeader = options?.addHeader === true || String(options?.addHeader).toLowerCase() === 'true';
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
    ...options,
    addHeader: wantsHeader,
    preview: true,
  });
  window.open(fallbackUrl, '_blank', 'noopener,noreferrer');
};

/**
 * Opens the official AWS billing invoice PDF in a new tab directly.
 * Defaults to Without Header (addHeader=false) unless explicitly requested.
 */
export const openBillingPdf = (patientIdOrObj, options = {}) => {
  const wantsHeader = options?.addHeader === true || String(options?.addHeader).toLowerCase() === 'true';
  const cleanPid = typeof patientIdOrObj === 'object'
    ? normalizePatientId(patientIdOrObj?.patientId || patientIdOrObj?.slNo || patientIdOrObj?.id)
    : normalizePatientId(patientIdOrObj);

  const directAwsUrl = extractDirectBillingPdfUrl(patientIdOrObj, {
    addHeader: wantsHeader,
    targetUrl: options?.targetUrl || options?.billUrl || options?.invoiceUrl || '',
  });

  if (directAwsUrl) {
    window.open(directAwsUrl, '_blank', 'noopener,noreferrer');
    return;
  }

  if (!cleanPid) return;

  const fallbackUrl = getBillingPdfUrl(cleanPid, {
    ...options,
    addHeader: wantsHeader,
    preview: true,
  });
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

const isSessionHeartbeatRequest = (url = '') => {
  return String(url || '').toLowerCase().includes('/session/heartbeat');
};

const didTouchUpstream = (response) => {
  if (!response?.headers) return false;
  const val =
    typeof response.headers.get === 'function'
      ? response.headers.get('x-upstream-touched')
      : response.headers['x-upstream-touched'];
  return String(val || '').toLowerCase() === 'true';
};

// Response interceptor: log out automatically if session ID is missing OR server/upstream returns 1140/1150/401
api.interceptors.response.use(
  (response) => {
    const reqUrl = response.config?.url;
    if (
      !isPublicAuthRequest(reqUrl) &&
      (!hasStoredSessionId() || isSessionTimeout(response.data))
    ) {
      const reasonMsg = response.data?.Message || 'Session expired or not found. Please login again.';
      console.warn('[API] Missing or invalid session (1140/no session). Redirecting to login.');
      triggerForceLogout(reasonMsg);
    } else if (
      !isPublicAuthRequest(reqUrl) &&
      !isSessionHeartbeatRequest(reqUrl) &&
      didTouchUpstream(response) &&
      typeof window !== 'undefined' &&
      typeof window.resetAwsSessionTimer === 'function'
    ) {
      window.resetAwsSessionTimer();
    }
    return response;
  },
  (error) => {
    const reqUrl = error.config?.url;
    const isPublic = isPublicAuthRequest(reqUrl);
    const isUnauthorized = error.response?.status === 401;
    const isTimeout = isSessionTimeout(error.response?.data);

    if (!isPublic && (!hasStoredSessionId() || isUnauthorized || isTimeout)) {
      const reasonMsg =
        error.response?.data?.Message ||
        'Session expired or not found. Please login again.';
      console.warn('[API] Missing/expired session (401/1140). Redirecting to login.');
      triggerForceLogout(reasonMsg);
    } else {
      if (
        !isPublic &&
        !isSessionHeartbeatRequest(reqUrl) &&
        didTouchUpstream(error.response) &&
        typeof window !== 'undefined' &&
        typeof window.resetAwsSessionTimer === 'function'
      ) {
        window.resetAwsSessionTimer();
      }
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
