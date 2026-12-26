import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DEFAULT_FEATURES = {
  whatsappHub: true,
  machineStatusHub: true,
  onlineBooking: true,
  lisFeatures: true,
  patientEmr: true,
  activityLog: true,
  deletePatient: true,
  tenStageJourney: true,
  printBarcode: true,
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

function loadFrontendLabConfig() {
  const configPath = path.resolve(__dirname, 'lab.config.json');
  if (!fs.existsSync(configPath)) {
    throw new Error(`[vite] Missing required configuration file: ${configPath}`);
  }
  let parsed;
  try {
    parsed = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  } catch (err) {
    throw new Error(`[vite] Invalid JSON in ${configPath}: ${err.message}`);
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error(`[vite] ${configPath} must be a JSON object.`);
  }
  const missing = REQUIRED_CLIENT_KEYS.filter(
    (k) => parsed[k] === undefined || parsed[k] === null || String(parsed[k]).trim() === ''
  );
  if (missing.length > 0) {
    throw new Error(`[vite] Missing required key(s) in ${configPath}: ${missing.join(', ')}`);
  }

  return {
    ...parsed,
    features: {
      ...DEFAULT_FEATURES,
      ...(parsed?.features || {}),
    },
  };
}

const labConfig = loadFrontendLabConfig();
const localBackendTarget = `http://localhost:${Number(labConfig.localPort)}`;
const betterStackTarget = String(labConfig.betterStackUrl || '').replace(/\/+$/, '');

// Plugin to inject labName, labLocation, and logoUrl strictly from client/lab.config.json into index.html
const labHtmlMetaPlugin = () => ({
  name: 'lab-html-meta',
  transformIndexHtml(html) {
    const titleText = labConfig.labLocation
      ? `${labConfig.labName} - ${labConfig.labLocation}`
      : labConfig.labName;
    const descText = `Professional Laboratory Information System (LIS) for ${labConfig.labName}${labConfig.labLocation ? `, Location: ${labConfig.labLocation}` : ''}`;
    const safeLogo = String(labConfig.logoUrl).replace(/"/g, '&quot;');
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
      ...(betterStackTarget
        ? {
            '/betterstack-api': {
              target: betterStackTarget,
              changeOrigin: true,
              rewrite: (p) => p.replace(/^\/betterstack-api/, ''),
              headers: {
                Authorization: 'Bearer yrbEUMHrbSqwpLYoX2Mjr5Wn',
              },
            },
          }
        : {}),
    },
  },
});
