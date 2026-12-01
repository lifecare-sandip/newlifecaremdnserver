import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.resolve(__dirname, '../data');
const DATA_FILE = path.join(DATA_DIR, 'booking_links.json');

// Memory store: normalized patientId -> { patientId, bookingId, tests, patient, linkedAt }
const linksByPatientId = new Map();
let isInitialized = false;

const normalizePid = (pid) => {
  if (!pid) return '';
  const raw = String(pid).trim().toUpperCase();
  return raw.startsWith('P') ? `P${raw.replace(/^P+/i, '')}` : `P${raw}`;
};

const loadFromFile = () => {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (fs.existsSync(DATA_FILE)) {
      const content = fs.readFileSync(DATA_FILE, 'utf-8');
      const data = JSON.parse(content || '{}');
      for (const [pid, record] of Object.entries(data)) {
        const normPid = normalizePid(pid);
        if (normPid && record && record.bookingId) {
          linksByPatientId.set(normPid, {
            ...record,
            patientId: normPid,
          });
        }
      }
    }
    isInitialized = true;
  } catch (err) {
    console.warn('[BookingLink] Error loading from local store:', err.message);
  }
};

const saveToFile = () => {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const plainObj = Object.fromEntries(linksByPatientId.entries());
    fs.writeFileSync(DATA_FILE, JSON.stringify(plainObj, null, 2), 'utf-8');
  } catch (err) {
    console.warn('[BookingLink] Error saving to local store:', err.message);
  }
};

const ensureInitialized = () => {
  if (!isInitialized) {
    loadFromFile();
    isInitialized = true;
  }
};

loadFromFile();

export const bookingLinkService = {
  /**
   * Link a registered LIS patientId to an external public bookingId
   */
  linkPatient(patientId, { bookingId, tests = [], patient = null } = {}) {
    ensureInitialized();
    const normPid = normalizePid(patientId);
    const cleanBookingId = String(bookingId || '').trim();
    if (!normPid || !cleanBookingId) return null;

    const record = {
      patientId: normPid,
      bookingId: cleanBookingId,
      tests: Array.isArray(tests) ? tests : [],
      patient: patient || null,
      linkedAt: new Date().toISOString(),
    };

    linksByPatientId.set(normPid, record);
    saveToFile();
    return record;
  },

  /**
   * Retrieve booking link metadata for a patientId (returns null if patient was not fetched via booking)
   */
  getByPatientId(patientId) {
    ensureInitialized();
    const normPid = normalizePid(patientId);
    if (!normPid) return null;
    return linksByPatientId.get(normPid) || null;
  },

  /**
   * Update cached tests for a linked patient
   */
  updateLinkedTests(patientId, tests = []) {
    ensureInitialized();
    const normPid = normalizePid(patientId);
    const existing = normPid ? linksByPatientId.get(normPid) : null;
    if (!existing) return null;
    const updated = {
      ...existing,
      tests: Array.isArray(tests) ? tests : existing.tests,
      updatedAt: new Date().toISOString(),
    };
    linksByPatientId.set(normPid, updated);
    saveToFile();
    return updated;
  },
};
