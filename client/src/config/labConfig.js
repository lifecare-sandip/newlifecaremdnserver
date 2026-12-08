/* global __LAB_CONFIG__ */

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
  logoUrl: '/logo.jpg',
  loginBgUrl: '/images/clinical-reception-bg.jpg',
  apiBaseUrl: 'https://newlifecaremdnserver.onrender.com',
  localPort: 5001,
  betterStackUrl: 'https://incidents.betterstack.com',
};

const injected = typeof __LAB_CONFIG__ !== 'undefined' && __LAB_CONFIG__ ? __LAB_CONFIG__ : {};

const cleanBase = (url) => String(url || '').trim().replace(/\/+$/, '');
const localPort = Number(injected.localPort || DEFAULT_LAB_CONFIG.localPort) || 5001;

export const LAB_CONFIG = {
  ...DEFAULT_LAB_CONFIG,
  ...injected,
  apiBaseUrl: cleanBase(injected.apiBaseUrl || DEFAULT_LAB_CONFIG.apiBaseUrl),
  localPort,
  localApiBaseUrl: `http://localhost:${localPort}`,
  betterStackUrl: cleanBase(injected.betterStackUrl || DEFAULT_LAB_CONFIG.betterStackUrl),
};

export default LAB_CONFIG;
