import crypto from 'crypto';
import { config } from '../config/config.env.js';

const DEFAULT_TIMEOUT_MS = 30000;

export const resolvePromptBatchUrl = (rawUrl = config.prompt?.endpoint || config.prompt?.apiUrl) => {
  const clean = String(rawUrl || '').trim().replace(/\/+$/, '');
  if (!clean) return '';
  return clean.toLowerCase().endsWith('/api/prompts/batch')
    ? clean
    : `${clean}/api/prompts/batch`;
};

/**
 * Generates a time-bound SHA-256 token for Multi-Lab Smart Result Prompt API v3.1.
 * Token structure: `${labId}:${expiryUnixSeconds}:${sha256Hex}` (12 hours max validity).
 * Keeps promptSecret strictly on the Node.js backend.
 */
export const generatePromptToken = (
  labId = config.lab.path,
  labSecret = config.prompt.secret,
  ttlSeconds = config.prompt.ttlSeconds
) => {
  const cleanLabId = String(labId || '').trim().replace(/:/g, '');
  const cleanSecret = String(labSecret || '').trim();
  if (!cleanLabId || !cleanSecret) {
    return null;
  }

  const safeTtl = Math.min(43200, Math.max(60, Number(ttlSeconds) || 43200));
  const expiry = Math.floor(Date.now() / 1000) + safeTtl;
  const signature = crypto
    .createHash('sha256')
    .update(`${cleanLabId}:${expiry}:${cleanSecret}`)
    .digest('hex');

  return `${cleanLabId}:${expiry}:${signature}`;
};

/**
 * Returns public prompt client config (endpoint, apiUrl, and freshly signed 12h token — never promptSecret).
 */
export const getClientPromptConfig = () => {
  const endpoint = resolvePromptBatchUrl();
  const apiUrl = endpoint.replace(/\/api\/prompts\/batch$/i, '');
  const token = generatePromptToken();
  return {
    endpoint,
    apiUrl,
    token,
    configured: Boolean(endpoint && token),
  };
};

/**
 * Server-to-server batch fetch against configured promptEndpoint with a 30s timeout.
 * Always fails silently to `{}` so clinical report entry is never blocked.
 */
export const fetchPromptsBatch = async (
  testNames = [],
  endpointOverride = config.prompt?.endpoint || config.prompt?.apiUrl
) => {
  const batchUrl = resolvePromptBatchUrl(endpointOverride);
  if (!batchUrl || !Array.isArray(testNames) || testNames.length === 0) {
    return {};
  }

  const token = generatePromptToken();
  if (!token) {
    return {};
  }

  const cleanedNames = Array.from(
    new Set(testNames.map((n) => String(n || '').trim()).filter(Boolean))
  );
  if (cleanedNames.length === 0) {
    return {};
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS);

  try {
    const res = await fetch(batchUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json; charset=UTF-8',
      },
      body: JSON.stringify({ token, testNames: cleanedNames }),
      signal: controller.signal,
    });

    if (!res.ok) {
      return {};
    }
    const data = await res.json();
    return data && typeof data === 'object' ? data : {};
  } catch {
    return {};
  } finally {
    clearTimeout(timer);
  }
};
