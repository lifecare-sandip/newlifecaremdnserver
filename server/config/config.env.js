import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load environment variables from server/.env or root .env
dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config();

// Load server/lab.config.json strictly — throw immediately if missing, invalid, or incomplete
const loadLabFileConfig = () => {
  const filePath = path.resolve(__dirname, '../lab.config.json');
  if (!fs.existsSync(filePath)) {
    throw new Error(`[Config] Missing required configuration file: ${filePath}`);
  }
  let parsed;
  try {
    parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (err) {
    throw new Error(`[Config] Invalid JSON in ${filePath}: ${err.message}`);
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error(`[Config] ${filePath} must export a JSON object.`);
  }
  const requiredKeys = [
    'labName',
    'labShortName',
    'labLocation',
    'labAddress',
    'labPhone',
    'labEmail',
    'labWebsite',
    'logoUrl',
    'upstreamDomain',
    'upstreamPath',
    'upstreamCookieName',
  ];
  const missing = requiredKeys.filter(
    (k) => parsed[k] === undefined || parsed[k] === null || String(parsed[k]).trim() === ''
  );
  if (missing.length > 0) {
    throw new Error(`[Config] Missing required key(s) in ${filePath}: ${missing.join(', ')}`);
  }
  return parsed;
};

const labFile = loadLabFileConfig();
const requireStr = (key) => {
  const v = labFile[key];
  if (v === undefined || v === null || String(v).trim() === '') {
    throw new Error(`[Config] Missing required lab.config.json field: ${key}`);
  }
  return String(v).trim();
};
const optionalStr = (key, defaultVal = '') => {
  const v = labFile[key];
  return v !== undefined && v !== null && String(v).trim() !== '' ? String(v).trim() : defaultVal;
};
const cleanBase = (url) => String(url || '').trim().replace(/\/+$/, '');
const normalizeAssetUrl = (url, keyName) => {
  const raw = String(url || '').trim();
  if (!raw) {
    throw new Error(`[Config] Missing required asset URL in server/lab.config.json: ${keyName}`);
  }
  if (/^(https?:)?\/\//i.test(raw) || raw.startsWith('data:') || raw.startsWith('blob:') || raw.startsWith('/')) {
    return raw;
  }
  return `/${raw}`;
};

const resolvedLabLocation = requireStr('labLocation');
const resolvedLabSubtitle = optionalStr('labSubtitle', 'Diagnostic Centre');
const defaultTagline = resolvedLabLocation
  ? `${resolvedLabSubtitle} • ${resolvedLabLocation}`
  : resolvedLabSubtitle;
const cleanUpstreamPath = requireStr('upstreamPath').replace(/^\/+|\/+$/g, '');
const cleanUpstreamDomain = cleanBase(requireStr('upstreamDomain'));

export const config = {
  port:
    process.env.NODE_ENV === 'production' && process.env.PORT
      ? Number(process.env.PORT)
      : Number(labFile.localPort) || (() => { throw new Error('[Config] Missing localPort in server/lab.config.json'); })(),
  nodeEnv: process.env.NODE_ENV || 'development',
  jwtSecret: process.env.JWT_SECRET || 'lis_secret_key_clinic_2026_jwt_token',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '24h',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:3000',
  allowedOrigins: [
    'http://localhost:3000',
    'http://localhost:5173',
    process.env.CLIENT_URL,
    process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : null,
  ].filter(Boolean),

  // Upstream LIS AWS Server & Lab Branding configuration (strictly driven by server/lab.config.json — no fallbacks)
  lab: {
    name: requireStr('labName'),
    shortName: requireStr('labShortName'),
    subtitle: resolvedLabSubtitle,
    nativeName: optionalStr('labNativeName', ''),
    tagline: optionalStr('labTagline', defaultTagline),
    location: resolvedLabLocation,
    locationFull: optionalStr('labLocationFull', resolvedLabLocation),
    address: requireStr('labAddress'),
    phone: requireStr('labPhone'),
    email: requireStr('labEmail'),
    brandingWebsite: cleanBase(requireStr('labWebsite')),
    logoUrl: normalizeAssetUrl(requireStr('logoUrl'), 'logoUrl'),
    loginBgUrl: optionalStr('loginBgUrl')
      ? normalizeAssetUrl(optionalStr('loginBgUrl'), 'loginBgUrl')
      : '/images/clinical-reception-bg.jpg',
    path: cleanUpstreamPath,
    databaseInit: cleanUpstreamPath,
    domain: cleanUpstreamDomain,
    get url() {
      return this.path ? `${this.domain}/${this.path}` : this.domain;
    },
    website: cleanUpstreamDomain,
    cookieName: requireStr('upstreamCookieName'),
  },

  // External Public Booking Website API configuration
  booking: {
    apiUrl: cleanBase(optionalStr('bookingApiUrl', '')),
    apiKey: (process.env.BOOKING_API_KEY || '').trim(),
    timeoutMs: parseInt(process.env.BOOKING_API_TIMEOUT_MS, 10) || 10000,
  },

  betterStackUrl: cleanBase(optionalStr('betterStackUrl', '')),

  // Multi-Lab Smart Result Prompt API v3.1 (secret stays strictly on Node.js backend)
  prompt: (() => {
    const rawPromptEndpoint = cleanBase(
      optionalStr(
        'promptEndpoint',
        optionalStr('promptApiUrl', process.env.PROMPT_ENDPOINT || process.env.PROMPT_API_URL || cleanUpstreamDomain)
      )
    );
    const endpoint = rawPromptEndpoint
      ? (rawPromptEndpoint.toLowerCase().endsWith('/api/prompts/batch')
          ? rawPromptEndpoint
          : `${rawPromptEndpoint}/api/prompts/batch`)
      : '';
    const apiUrl = endpoint.replace(/\/api\/prompts\/batch$/i, '');
    return {
      endpoint,
      apiUrl,
      secret: optionalStr(
        'promptSecretKey',
        optionalStr('promptSecret', process.env.PROMPT_SECRET_KEY || process.env.PROMPT_SECRET || '')
      ),
      ttlSeconds: 12 * 3600,
    };
  })(),

  // 24 Hour TTL for Master Data Lists
  cacheTtlSeconds: parseInt(process.env.CACHE_TTL_SECONDS, 10) || 86400, // 24 hours
};
