import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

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

function loadFrontendLabConfig() {
  const configPath = path.resolve(__dirname, 'lab.config.json');
  try {
    if (fs.existsSync(configPath)) {
      const parsed = JSON.parse(fs.readFileSync(configPath, 'utf8'));
      return { ...DEFAULT_LAB_CONFIG, ...parsed };
    }
  } catch (err) {
    console.warn('[vite] Failed to read client/lab.config.json, using defaults:', err.message);
  }
  return DEFAULT_LAB_CONFIG;
}

const labConfig = loadFrontendLabConfig();
const localBackendTarget = `http://localhost:${Number(labConfig.localPort) || 5001}`;
const betterStackTarget = String(labConfig.betterStackUrl || 'https://incidents.betterstack.com').replace(/\/+$/, '');

// Plugin to inject labName, labLocation, and logoUrl from lab.config.json into index.html
const labHtmlMetaPlugin = () => ({
  name: 'lab-html-meta',
  transformIndexHtml(html) {
    const titleText = labConfig.labLocation
      ? `${labConfig.labName} - ${labConfig.labLocation}`
      : labConfig.labName;
    const descText = `Professional Laboratory Information System (LIS) for ${labConfig.labName}${labConfig.labLocation ? `, Location: ${labConfig.labLocation}` : ''}`;
    const safeLogo = String(labConfig.logoUrl || '/logo.jpg').replace(/"/g, '&quot;');
    const safeDesc = descText.replace(/"/g, '&quot;');

    return html
      .replace(/<link\s+rel=["']icon["'][^>]*>/i, `<link rel="icon" href="${safeLogo}" />`)
      .replace(/<title>[\s\S]*?<\/title>/i, `<title>${titleText}</title>`)
      .replace(/<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i, `<meta name="description" content="${safeDesc}" />`);
  },
});

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    labHtmlMetaPlugin(),
  ],
  define: {
    __LAB_CONFIG__: JSON.stringify(labConfig),
  },
  server: {
    port: 3000,
    proxy: {
      '/api': {
        target: localBackendTarget,
        changeOrigin: true,
      },
      '/betterstack-api': {
        target: betterStackTarget,
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/betterstack-api/, ''),
        headers: {
          Authorization: 'Bearer yrbEUMHrbSqwpLYoX2Mjr5Wn',
        },
      },
    },
  },
});
