/* global __LAB_CONFIG__ */
import { useState, useEffect } from 'react';

export const DEFAULT_LOGO_FALLBACK = '/logo.jpg';

const DEFAULT_LAB_CONFIG = {
  labName: 'New Life Care Diagnostic Centre',
  labShortName: 'New Life Care',
  labSubtitle: 'Diagnostic Centre',
  labNativeName: '',
  labTagline: 'Diagnostic Centre • Midnapore',
  labLocation: 'Midnapore',
  labLocationFull: 'Keranitola, Midnapore Town',
  labAddress: 'KERANITOLA, STATION ROAD, PASCHIM MIDNAPORE (WB) PIN - 721101',
  labPhone: '9733525031, 9647393949',
  labEmail: 'noreply@labexperts.in',
  labWebsite: 'https://newlifecare.labexperts.in',
  logoUrl: DEFAULT_LOGO_FALLBACK,
  loginBgUrl: '/images/clinical-reception-bg.jpg',
  apiBaseUrl: 'https://newlifecaremdnserver.onrender.com',
  localPort: 5001,
  betterStackUrl: 'https://incidents.betterstack.com',
};

const injected = typeof __LAB_CONFIG__ !== 'undefined' && __LAB_CONFIG__ ? __LAB_CONFIG__ : {};

const cleanBase = (url) => String(url || '').trim().replace(/\/+$/, '');

export const normalizeAssetUrl = (url, fallback = DEFAULT_LOGO_FALLBACK) => {
  const raw = String(url || '').trim();
  if (!raw) return fallback;
  if (/^(https?:)?\/\//i.test(raw) || raw.startsWith('data:') || raw.startsWith('blob:') || raw.startsWith('/')) {
    return raw;
  }
  return `/${raw}`;
};

export const handleLogoError = (e) => {
  const img = e?.currentTarget;
  if (!img || img.dataset.logoFallbackApplied === '1') return;
  img.dataset.logoFallbackApplied = '1';
  img.src = DEFAULT_LOGO_FALLBACK;
};

const localPort = Number(injected.localPort || DEFAULT_LAB_CONFIG.localPort) || 5001;

export const LAB_CONFIG = {
  ...DEFAULT_LAB_CONFIG,
  ...injected,
  logoUrl: normalizeAssetUrl(injected.logoUrl || DEFAULT_LAB_CONFIG.logoUrl, DEFAULT_LOGO_FALLBACK),
  loginBgUrl: normalizeAssetUrl(injected.loginBgUrl || DEFAULT_LAB_CONFIG.loginBgUrl, '/images/clinical-reception-bg.jpg'),
  apiBaseUrl: cleanBase(injected.apiBaseUrl || DEFAULT_LAB_CONFIG.apiBaseUrl),
  localPort,
  localApiBaseUrl: `http://localhost:${localPort}`,
  betterStackUrl: cleanBase(injected.betterStackUrl || DEFAULT_LAB_CONFIG.betterStackUrl),
};

const listeners = new Set();
let configVersion = 0;
let syncPromise = null;

const notifyListeners = () => {
  configVersion += 1;
  listeners.forEach((fn) => fn(configVersion));
};

const applyFavicon = (logoUrl) => {
  if (typeof document === 'undefined' || !logoUrl) return;
  let link = document.querySelector('link[rel="icon"]');
  if (!link) {
    link = document.createElement('link');
    link.rel = 'icon';
    document.head.appendChild(link);
  }
  link.href = logoUrl;
};

const resolveRuntimeApiBase = () => {
  const envUrl = typeof import.meta !== 'undefined' ? import.meta.env?.VITE_API_BASE_URL : undefined;
  const isLocalhost =
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
  if (isLocalhost) {
    return LAB_CONFIG.localApiBaseUrl || cleanBase(envUrl) || 'http://localhost:5001';
  }
  return LAB_CONFIG.apiBaseUrl || cleanBase(envUrl) || 'https://newlifecaremdnserver.onrender.com';
};

/**
 * Sync lab branding, logo URL, contact info, and BetterStack URL from backend /api/health
 * so changes in server/lab.config.json automatically reflect in the UI at runtime.
 */
export const syncLabConfigFromServer = async () => {
  if (syncPromise) return syncPromise;

  syncPromise = (async () => {
    try {
      const base = resolveRuntimeApiBase();
      const res = await fetch(`${base}/api/health`, { method: 'GET' });
      if (!res.ok) return LAB_CONFIG;
      const data = await res.json();
      const serverLab = data?.lab;
      if (!serverLab || typeof serverLab !== 'object') return LAB_CONFIG;

      const assignIfPresent = (targetKey, ...candidates) => {
        for (const val of candidates) {
          if (val !== undefined && val !== null && String(val).trim() !== '') {
            LAB_CONFIG[targetKey] = String(val).trim();
            return;
          }
        }
      };

      assignIfPresent('labName', serverLab.labName, serverLab.name, data.clinic);
      assignIfPresent('labShortName', serverLab.labShortName, serverLab.shortName);
      assignIfPresent('labSubtitle', serverLab.labSubtitle);
      if (serverLab.labNativeName !== undefined) {
        LAB_CONFIG.labNativeName = String(serverLab.labNativeName || '').trim();
      }
      assignIfPresent('labLocation', serverLab.labLocation, serverLab.location);
      assignIfPresent('labLocationFull', serverLab.labLocationFull, serverLab.labLocation, serverLab.location);
      assignIfPresent('labTagline', serverLab.labTagline);
      assignIfPresent('labAddress', serverLab.labAddress);
      assignIfPresent('labPhone', serverLab.labPhone);
      assignIfPresent('labEmail', serverLab.labEmail);
      assignIfPresent('labWebsite', cleanBase(serverLab.labWebsite || serverLab.website));
      assignIfPresent('betterStackUrl', cleanBase(serverLab.betterStackUrl));

      if (serverLab.logoUrl) {
        LAB_CONFIG.logoUrl = normalizeAssetUrl(serverLab.logoUrl, DEFAULT_LOGO_FALLBACK);
        applyFavicon(LAB_CONFIG.logoUrl);
      }
      if (serverLab.loginBgUrl) {
        LAB_CONFIG.loginBgUrl = normalizeAssetUrl(serverLab.loginBgUrl, '/images/clinical-reception-bg.jpg');
      }

      notifyListeners();
      return LAB_CONFIG;
    } catch {
      syncPromise = null;
      return LAB_CONFIG;
    }
  })();

  return syncPromise;
};

export const useLabConfig = () => {
  const [, setVersion] = useState(configVersion);

  useEffect(() => {
    const listener = (nextVersion) => setVersion(nextVersion);
    listeners.add(listener);
    syncLabConfigFromServer();
    return () => {
      listeners.delete(listener);
    };
  }, []);

  return LAB_CONFIG;
};

export default LAB_CONFIG;
