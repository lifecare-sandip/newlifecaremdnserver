import axios from 'axios';
import { config } from '../config/config.env.js';

/**
 * Normalize gender string to Male | Female | Transgender
 */
const normalizeBookingGender = (raw) => {
  const s = String(raw || '').trim().toLowerCase();
  if (s.startsWith('f')) return 'Female';
  if (s.startsWith('t') || s.startsWith('o')) return 'Transgender';
  return 'Male';
};

/**
 * Infer default title from gender if title is omitted
 */
const inferTitle = (rawTitle, gender) => {
  const t = String(rawTitle || '').trim();
  if (t) return t;
  return gender === 'Female' ? 'Mrs' : 'Mr';
};

/**
 * Normalize age unit to Years | Months | Days
 */
const normalizeAgeUnit = (raw) => {
  const s = String(raw || '').trim().toLowerCase();
  if (s.startsWith('m')) return 'Months';
  if (s.startsWith('d')) return 'Days';
  return 'Years';
};

/**
 * Normalize test/profile/package/template type string
 */
const normalizeItemType = (rawType) => {
  const s = String(rawType || '').trim().toUpperCase();
  if (s === 'PKG' || s === 'PACKAGE') return 'PKG';
  if (s === 'PROF' || s === 'PROFILE') return 'PROF';
  if (s === 'TEMP' || s === 'TEMPLATE') return 'TEMPLATE';
  return 'TEST';
};

/**
 * Normalize a single booked item entry (supports object or token string like "TEST|T12")
 */
const normalizeBookedItem = (rawItem) => {
  if (!rawItem) return null;

  if (typeof rawItem === 'string') {
    const clean = rawItem.trim();
    if (!clean) return null;
    if (clean.includes('|')) {
      const [prefix, id] = clean.split('|');
      return {
        type: normalizeItemType(prefix),
        id: String(id || '').trim(),
        name: '',
        rate: null,
      };
    }
    return {
      type: 'TEST',
      id: '',
      name: clean,
      rate: null,
    };
  }

  if (typeof rawItem === 'object') {
    const rawType = rawItem.type || rawItem.itemType || rawItem.category || rawItem.kind || 'TEST';
    const id = String(
      rawItem.testId ??
        rawItem.profileId ??
        rawItem.packageId ??
        rawItem.templateId ??
        rawItem.templatesId ??
        rawItem.id ??
        rawItem.code ??
        ''
    ).trim();
    const name = String(
      rawItem.name ??
        rawItem.testName ??
        rawItem.title ??
        rawItem.TEMPLATE_NAME ??
        ''
    ).trim();
    const rate =
      rawItem.rate !== undefined && rawItem.rate !== null && rawItem.rate !== ''
        ? Number(rawItem.rate)
        : rawItem.price !== undefined && rawItem.price !== null && rawItem.price !== ''
        ? Number(rawItem.price)
        : null;

    if (!id && !name) return null;
    return {
      type: normalizeItemType(rawType),
      id,
      name,
      rate: Number.isFinite(rate) ? rate : null,
    };
  }

  return null;
};

/**
 * Normalize raw JSON payload returned by the external public booking portal
 */
export const normalizeExternalBookingPayload = (rawPayload, requestedBookingId = '') => {
  const root =
    rawPayload?.booking ||
    rawPayload?.data?.booking ||
    rawPayload?.data ||
    rawPayload?.payLoadJSON?.booking ||
    rawPayload?.payLoadJSON ||
    rawPayload;

  if (!root || typeof root !== 'object') {
    return null;
  }

  const bookingId = String(
    root.bookingId ||
      root.booking_id ||
      root.serialNo ||
      root.slNo ||
      root.id ||
      requestedBookingId ||
      ''
  ).trim();

  const p = root.patient && typeof root.patient === 'object' ? root.patient : root;

  const gender = normalizeBookingGender(p.gender ?? p.sex ?? root.gender);
  const title = inferTitle(p.title ?? p.salutation ?? root.title, gender);
  const name = String(
    p.name ?? p.patientName ?? p.fullName ?? root.patientName ?? root.name ?? ''
  ).trim();
  const mobile = String(
    p.mobile ?? p.phone ?? p.contact ?? p.phoneNumber ?? root.mobile ?? root.phone ?? ''
  )
    .replace(/\D/g, '')
    .slice(-10);
  const age = String(p.age ?? root.age ?? '').replace(/\D/g, '');
  const ageUnit = normalizeAgeUnit(p.age_unit ?? p.ageUnit ?? root.age_unit ?? root.ageUnit);

  const rawCollection = String(
    p.sampleType ?? p.collectionType ?? root.collectionType ?? root.sampleType ?? ''
  )
    .trim()
    .toLowerCase();
  // Home collection / outside collection maps to Outside in LIS Add Patient
  const sampleType =
    rawCollection === 'outside' || rawCollection.includes('home') ? 'Outside' : 'Inside';

  const regDate = String(
    p.regDate ?? p.collectionDate ?? p.preferredDate ?? root.collectionDate ?? root.regDate ?? ''
  ).trim();

  const referedDr = String(
    p.referedDr ?? p.referDoctor ?? p.doctorName ?? root.referedDr ?? root.doctorName ?? ''
  ).trim();

  const rawTests =
    root.tests ||
    root.selectedTests ||
    root.investigations ||
    root.items ||
    p.tests ||
    [];

  const tests = (Array.isArray(rawTests) ? rawTests : [])
    .map(normalizeBookedItem)
    .filter(Boolean);

  return {
    bookingId,
    patient: {
      title,
      name,
      mobile,
      age,
      age_unit: ageUnit,
      gender,
      regDate,
      sampleType,
      referedDr: referedDr || 'Self',
      referDr: String(p.referDr ?? p.doctorId ?? '').trim(),
      refagent: String(p.refagent ?? p.referAgent ?? p.agentId ?? '').trim(),
      branch: String(p.branch ?? p.branchId ?? '0').trim() || '0',
      address: String(p.address ?? root.address ?? '').trim(),
      email: String(p.email ?? root.email ?? '').trim(),
      collectionType: String(root.collectionType ?? p.collectionType ?? '').trim(),
    },
    tests,
  };
};

/**
 * Fetch booking record by Booking ID from the configured external Public Booking Website API
 */
export const fetchExternalBooking = async (bookingId) => {
  const cleanId = String(bookingId || '').trim();
  if (!cleanId) {
    const err = new Error('Booking ID is required');
    err.statusCode = 400;
    throw err;
  }

  const baseUrl = config.booking?.apiUrl;
  if (!baseUrl) {
    const err = new Error(
      'Public Booking API URL (BOOKING_API_URL) is not configured in server/.env.'
    );
    err.statusCode = 503;
    throw err;
  }

  let targetUrl = '';
  if (baseUrl.includes('{bookingId}')) {
    targetUrl = baseUrl.replace('{bookingId}', encodeURIComponent(cleanId));
  } else if (baseUrl.includes(':bookingId')) {
    targetUrl = baseUrl.replace(':bookingId', encodeURIComponent(cleanId));
  } else if (baseUrl.includes('?')) {
    targetUrl = `${baseUrl}&bookingId=${encodeURIComponent(cleanId)}`;
  } else {
    targetUrl = `${baseUrl}/${encodeURIComponent(cleanId)}`;
  }

  const headers = {
    Accept: 'application/json',
  };
  if (config.booking?.apiKey) {
    headers['x-api-key'] = config.booking.apiKey;
    headers.Authorization = `Bearer ${config.booking.apiKey}`;
  }

  try {
    const res = await axios.get(targetUrl, {
      headers,
      timeout: config.booking?.timeoutMs || 10000,
      validateStatus: () => true,
    });

    if (res.status === 404) {
      const err = new Error(`Booking ID "${cleanId}" was not found on the booking portal.`);
      err.statusCode = 404;
      throw err;
    }

    if (res.status >= 400 || res.data?.STATUS === 'FAILED' || res.data?.success === false) {
      const err = new Error(
        res.data?.Message ||
          res.data?.message ||
          `Booking portal returned status ${res.status} for Booking ID "${cleanId}".`
      );
      err.statusCode = res.status >= 400 ? res.status : 400;
      throw err;
    }

    const normalized = normalizeExternalBookingPayload(res.data, cleanId);
    if (!normalized || (!normalized.patient?.name && normalized.tests.length === 0)) {
      const err = new Error(`No patient or test details found for Booking ID "${cleanId}".`);
      err.statusCode = 404;
      throw err;
    }

    return normalized;
  } catch (err) {
    if (err.statusCode) throw err;
    const wrapped = new Error(
      `Unable to connect to Public Booking Portal (${err.message || 'Network error'}).`
    );
    wrapped.statusCode = 502;
    throw wrapped;
  }
};
