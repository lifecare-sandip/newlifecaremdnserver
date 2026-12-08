import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load environment variables from server/.env or root .env
dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config();

// Load server/lab.config.json when present (graceful fallback to env vars)
const loadLabFileConfig = () => {
  const filePath = path.resolve(__dirname, '../lab.config.json');
  try {
    if (fs.existsSync(filePath)) {
      return JSON.parse(fs.readFileSync(filePath, 'utf8')) || {};
    }
  } catch (err) {
    console.warn(`[Config] Note reading ${filePath}:`, err.message);
  }
  return {};
};

const labFile = loadLabFileConfig();
const pick = (...vals) => {
  for (const v of vals) {
    if (v !== undefined && v !== null && String(v).trim() !== '') {
      return String(v).trim();
    }
  }
  return '';
};
const cleanBase = (url) => String(url || '').trim().replace(/\/+$/, '');

export const config = {
  port:
    process.env.NODE_ENV === 'production' && process.env.PORT
      ? Number(process.env.PORT)
      : Number(labFile.localPort) || Number(process.env.PORT) || 5001,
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

  // Upstream LIS AWS Server & Lab Branding configuration (driven by root lab.config.json with .env fallback)
  lab: {
    name: pick(labFile.labName, process.env.LAB_NAME, 'New Life Care Diagnostic Centre'),
    shortName: pick(labFile.labShortName, process.env.LAB_SHORT_NAME, 'New Life Care'),
    location: pick(labFile.labLocation, process.env.LAB_LOCATION, 'Midnapore'),
    address: pick(
      labFile.labAddress,
      process.env.LAB_ADDRESS,
      'KERANITOLA, STATION ROAD, PASCHIM MIDNAPORE (WB) PIN - 721101'
    ),
    phone: pick(labFile.labPhone, process.env.LAB_PHONE, '9733525031, 9647393949'),
    email: pick(labFile.labEmail, process.env.LAB_EMAIL, 'noreply@labexperts.in'),
    brandingWebsite: cleanBase(pick(labFile.labWebsite, process.env.LAB_BRANDING_WEBSITE, 'https://newlifecare.labexperts.in')),
    logoUrl: pick(labFile.logoUrl, process.env.LAB_LOGO_URL, '/logo.jpg'),
    path: pick(labFile.upstreamPath, process.env.LAB_PATH, 'lifecare').replace(/^\/+|\/+$/g, ''),
    databaseInit: pick(labFile.upstreamPath, process.env.LAB_DATABASE_INIT, 'lifecare').replace(/^\/+|\/+$/g, ''),
    domain: cleanBase(pick(labFile.upstreamDomain, process.env.LAB_DOMAIN, 'https://lis.newlifecaremidnapore.com')),
    get url() {
      return this.path ? `${this.domain}/${this.path}` : this.domain;
    },
    website: cleanBase(pick(labFile.upstreamDomain, process.env.LAB_WEBSITE, 'https://lis.newlifecaremidnapore.com')),
    cookieName: pick(labFile.upstreamCookieName, process.env.LAB_COOKIE_NAME, 'lifecareauth'),
  },

  // External Public Booking Website API configuration
  booking: {
    apiUrl: cleanBase(pick(labFile.bookingApiUrl, process.env.BOOKING_API_URL)),
    apiKey: (process.env.BOOKING_API_KEY || '').trim(),
    timeoutMs: parseInt(process.env.BOOKING_API_TIMEOUT_MS, 10) || 10000,
  },

  betterStackUrl: cleanBase(pick(labFile.betterStackUrl, process.env.BETTERSTACK_URL, 'https://incidents.betterstack.com')),

  // 24 Hour TTL for Master Data Lists
  cacheTtlSeconds: parseInt(process.env.CACHE_TTL_SECONDS, 10) || 86400, // 24 hours
};
