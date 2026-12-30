/* global __LAB_CONFIG__ */

export const DEFAULT_FEATURES = {
  whatsappHub: true,
  machineStatusHub: true,
  onlineBooking: true,
  lisFeatures: true,
  patientEmr: true,
  activityLog: true,
  deletePatient: true,
  tenStageJourney: true,
  printBarcode: true,
  showHeartbeatTimer: true,
  enableCoupon: false,
};

const toFeatureBool = (val, fallback = true) => {
  if (val === undefined || val === null || val === '') return fallback;
  if (typeof val === 'boolean') return val;
  const s = String(val).trim().toLowerCase();
  if (s === 'false' || s === '0' || s === 'no' || s === 'n' || s === 'off') return false;
  if (s === 'true' || s === '1' || s === 'yes' || s === 'y' || s === 'on') return true;
  return Boolean(val);
};

export const resolveFeatureFlags = (rawConfig = {}) => {
  const nested = rawConfig?.features && typeof rawConfig.features === 'object' ? rawConfig.features : {};
  const resolved = {};
  for (const key of Object.keys(DEFAULT_FEATURES)) {
    const candidate = nested[key] !== undefined ? nested[key] : rawConfig?.[key];
    resolved[key] = toFeatureBool(candidate, DEFAULT_FEATURES[key]);
  }
  return resolved;
};

const REQUIRED_CLIENT_KEYS = [
  'labName',
  'labShortName',
  'labLocation',
  'labAddress',
  'labPhone',
  'labEmail',
  'labWebsite',
  'logoUrl',
  'localPort',
];

const injected = typeof __LAB_CONFIG__ !== 'undefined' && __LAB_CONFIG__ ? __LAB_CONFIG__ : null;

if (!injected || typeof injected !== 'object' || Array.isArray(injected)) {
  throw new Error(
    '[Config] Client configuration is missing. Ensure client/lab.config.json exists and restart/rebuild Vite.'
  );
}

const missingClientKeys = REQUIRED_CLIENT_KEYS.filter(
  (k) => injected[k] === undefined || injected[k] === null || String(injected[k]).trim() === ''
);
if (missingClientKeys.length > 0) {
  throw new Error(
    `[Config] Missing required key(s) in client/lab.config.json: ${missingClientKeys.join(', ')}`
  );
}

const cleanBase = (url) => String(url || '').trim().replace(/\/+$/, '');

export const normalizeAssetUrl = (url, keyName = 'logoUrl') => {
  const raw = String(url || '').trim();
  if (!raw) {
    throw new Error(`[Config] Missing required URL for ${keyName} in client/lab.config.json`);
  }
  if (/^(https?:)?\/\//i.test(raw) || raw.startsWith('data:') || raw.startsWith('blob:') || raw.startsWith('/')) {
    return raw;
  }
  return `/${raw}`;
};

export const handleLogoError = (e) => {
  const img = e?.currentTarget;
  if (!img) return;
  console.error('[Logo] Failed to load configured logoUrl from client/lab.config.json:', img.src);
};

const localPort = Number(injected.localPort);
if (!Number.isFinite(localPort) || localPort <= 0) {
  throw new Error('[Config] Invalid or missing localPort in client/lab.config.json');
}

export const LAB_CONFIG = {
  ...injected,
  logoUrl: normalizeAssetUrl(injected.logoUrl, 'logoUrl'),
  loginBgUrl: injected.loginBgUrl ? normalizeAssetUrl(injected.loginBgUrl, 'loginBgUrl') : '/images/clinical-reception-bg.jpg',
  apiBaseUrl: cleanBase(injected.apiBaseUrl),
  localPort,
  localApiBaseUrl: `http://localhost:${localPort}`,
  betterStackUrl: cleanBase(injected.betterStackUrl || ''),
  features: resolveFeatureFlags(injected),
};

export const isFeatureEnabled = (featureKey) => {
  return LAB_CONFIG.features?.[featureKey] !== false;
};

// Strictly driven by client/lab.config.json — never overwrite UI branding from remote servers
export const syncLabConfigFromServer = () => LAB_CONFIG;

export const useLabConfig = () => LAB_CONFIG;

export default LAB_CONFIG;
