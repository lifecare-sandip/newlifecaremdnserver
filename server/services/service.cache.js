import NodeCache from 'node-cache';
import { config } from '../config/config.env.js';
import { upstreamService } from './service.upstream.js';

const sigUrl = (file) => `${config.lab.url}/${file}`;

export const DEFAULT_SIGNATURES = [
  {
    id: '1',
    Id: 1,
    name: 'Bio-Chemistry',
    Name: 'Bio-Chemistry',
    post: 'Bio-Chemistry',
    Post: 'Bio-Chemistry',
    designation: 'Bio-Chemistry',
    image: sigUrl('Bio-Chemistry.png'),
    'Sign Image Source': sigUrl('Bio-Chemistry.png'),
  },
  {
    id: '2',
    Id: 2,
    name: 'Technician',
    Name: 'Technician',
    post: 'Technician',
    Post: 'Technician',
    designation: 'Technician',
    image: sigUrl('Bishakha.png'),
    'Sign Image Source': sigUrl('Bishakha.png'),
  },
  {
    id: '3',
    Id: 3,
    name: 'Microbiologist',
    Name: 'Microbiologist',
    post: 'Microbiologist',
    Post: 'Microbiologist',
    designation: 'Microbiologist',
    image: sigUrl('Microbiologist.png'),
    'Sign Image Source': sigUrl('Microbiologist.png'),
  },
  {
    id: '4',
    Id: 4,
    name: 'Pathologist',
    Name: 'Pathologist',
    post: 'Pathologist',
    Post: 'Pathologist',
    designation: 'Pathologist',
    image: sigUrl('PATHOLOGIST.png'),
    'Sign Image Source': sigUrl('PATHOLOGIST.png'),
  },
  {
    id: '5',
    Id: 5,
    name: 'Verification',
    Name: 'Verification',
    post: 'Verification',
    Post: 'Verification',
    designation: 'Verification',
    image: sigUrl('Signature.png'),
    'Sign Image Source': sigUrl('Signature.png'),
  },
];

// Cache keys matching user specification
export const CACHE_KEYS = {
  DEPT_LIST: 'DEPT_LIST',
  UNIT_LIST: 'UNIT_LIST',
  METHOD_LIST: 'METHOD_LIST',
  PROFILE_LIST: 'PROFILE_LIST',
  PKG_LIST: 'PKG_LIST',
  TEST_LIST: 'TEST_LIST',
  TEMPLATE_LIST: 'TEMPLATE_LIST',
  SAMPLE_LIST: 'SAMPLE_LIST',
  DOCT_LIST: 'DOCT_LIST',
  REFERANCE_LIST: 'REFERANCE_LIST',
  BRANCH_LIST: 'BRANCH_LIST',
  USER_LIST: 'USER_LIST',
  INTERPRETATION_LIST: 'INTERPRETATION_LIST',
};

// Upstream API mapping for each cache key
export const API_MAPPING = {
  [CACHE_KEYS.DEPT_LIST]: {
    api: 'GETDEPERTMENTIST',
    extract: (data) => data?.payLoadJSON?.depertments || [],
  },
  [CACHE_KEYS.UNIT_LIST]: {
    api: 'GETUNITLIST',
    extract: (data) =>
      (data?.payLoadJSON?.units || []).map((u) => {
        let name = String(u.Name ?? u.name ?? '');
        name = name.replace(/[\uFFFD\u00BF\uFEFF]/g, 'μ').replace(/^\?iu/i, 'μIU');
        if (/^iu\/ml$/i.test(name)) name = 'μIU/ml';
        return {
          ...u,
          Name: name,
          name,
        };
      }),
  },
  [CACHE_KEYS.METHOD_LIST]: {
    api: 'GETMETHODLIST',
    extract: (data) => data?.payLoadJSON?.methods || [],
  },
  [CACHE_KEYS.PROFILE_LIST]: {
    api: 'GETPROFILELIST',
    extract: (data) =>
      (data?.payLoadJSON?.profiles || []).map((p) => {
        const v = String(p?.Vowel ?? p?.vowel ?? p?.PROFILE_VOWEL ?? 'CITRT').trim().toUpperCase() || 'CITRT';
        const sn = String(p?.['Short Name'] ?? p?.shortName ?? p?.PROFILE_SHORT_NAME ?? '').trim().slice(0, 10);
        return {
          ...p,
          Vowel: v,
          vowel: v,
          'Short Name': sn,
          shortName: sn,
        };
      }),
  },
  [CACHE_KEYS.PKG_LIST]: {
    api: 'GETPACKAGELIST',
    extract: (data) => data?.payLoadJSON?.packages || [],
  },
  [CACHE_KEYS.TEST_LIST]: {
    api: 'GETTESTLIST',
    extract: (data) =>
      (data?.payLoadJSON?.tests || []).map((t) => {
        const v = String(t?.Vowel ?? t?.vowel ?? t?.TEST_VOWEL ?? 'CITRT').trim().toUpperCase() || 'CITRT';
        return {
          ...t,
          Vowel: v,
          vowel: v,
        };
      }),
  },
  [CACHE_KEYS.TEMPLATE_LIST]: {
    api: 'GETTEMPLATELIST',
    extract: (data) =>
      (data?.payLoadJSON?.templateList || data?.payLoadJSON?.templates || []).map((t) => {
        const sn = String(t?.shortName ?? t?.['Short Name'] ?? t?.shortname ?? '').trim().slice(0, 10);
        const v = String(t?.Vowel ?? t?.vowel ?? 'CITRT').trim().toUpperCase() || 'CITRT';
        return {
          ...t,
          shortName: sn,
          'Short Name': sn,
          Vowel: v,
          vowel: v,
        };
      }),
  },
  [CACHE_KEYS.INTERPRETATION_LIST]: {
    api: 'GETINTERPRETATIONLIST',
    extract: (data) => data?.payLoadJSON?.interpretations || [],
  },
  [CACHE_KEYS.SAMPLE_LIST]: {
    api: 'GETSAMPLELIST',
    extract: (data) => data?.payLoadJSON?.samples || [],
  },
  [CACHE_KEYS.DOCT_LIST]: {
    api: 'GETDOCTORLIST',
    extract: (data) => data?.payLoadJSON?.doctors || [],
  },
  [CACHE_KEYS.REFERANCE_LIST]: {
    api: 'GETREFERLIST',
    extract: (data) =>
      (data?.payLoadJSON?.refers || []).map((r) => ({
        ...r,
        'Refer Id': r['Refer Id'] || r['Doct Id'] || r.id || '',
        id: r.id || r['Refer Id'] || r['Doct Id'] || '',
      })),
  },
  [CACHE_KEYS.BRANCH_LIST]: {
    api: 'GETBRANCHLIST',
    extract: (data) => data?.payLoadJSON?.branches || [],
  },
  [CACHE_KEYS.USER_LIST]: {
    api: 'GETUSERLIST',
    extract: (data) => data?.payLoadJSON?.users || [],
  },
};

export const BASE_ACCESS_LEVELS = ['Super', 'Office', 'Branch', 'Technician', 'Settings', 'Microbiology User'];
export const EXCLUDED_ACCESS_LEVELS = new Set(['doctor', 'receptionist']);

/**
 * Extract all unique Access Levels / Roles from the upstream AWS GETUSERLIST response
 * merged with the standard system staff access levels (excluding Doctor & Receptionist).
 */
export const extractAccessLevelsFromUserPayload = (users = [], rawPayload = null, rawEnvelope = null) => {
  const seen = new Map();
  const addRole = (rawVal) => {
    const clean = String(rawVal ?? '').trim();
    if (!clean || clean === '{' || clean === '}' || clean.startsWith('{') || clean.startsWith('[')) return;
    const lower = clean.toLowerCase();
    if (EXCLUDED_ACCESS_LEVELS.has(lower)) return;
    if (!seen.has(lower)) {
      seen.set(lower, clean);
    }
  };

  BASE_ACCESS_LEVELS.forEach(addRole);

  const extractFromEntry = (entry) => {
    if (entry === null || entry === undefined) return;
    if (typeof entry === 'string') {
      const trimmed = entry.trim();
      if (!trimmed) return;
      if ((trimmed.startsWith('{') && trimmed.endsWith('}')) || (trimmed.startsWith('[') && trimmed.endsWith(']'))) {
        try {
          extractFromEntry(JSON.parse(trimmed));
          return;
        } catch {
          // Fall through if not valid JSON
        }
      }
      if (trimmed.includes(',')) {
        trimmed.split(',').forEach((part) => addRole(part));
      } else {
        addRole(trimmed);
      }
      return;
    }
    if (Array.isArray(entry)) {
      entry.forEach(extractFromEntry);
      return;
    }
    if (typeof entry === 'object') {
      addRole(
        entry.accessType ??
        entry.access ??
        entry.accessLevel ??
        entry.role ??
        entry.roleName ??
        entry.userType ??
        entry.Name ??
        entry.name ??
        entry.label ??
        entry.title ??
        entry.value
      );
    }
  };

  const scanContainer = (container) => {
    if (!container || typeof container !== 'object') return;
    for (const [key, val] of Object.entries(container)) {
      if (val === null || val === undefined) continue;
      if (key === 'users' || key === 'payLoadJSON' || key === 'nextId') continue;
      if (/(access|role|level|perm|usertype|user_type|group)/i.test(key)) {
        extractFromEntry(val);
      }
    }
  };

  scanContainer(rawEnvelope);
  scanContainer(rawPayload);

  if (Array.isArray(users)) {
    users.forEach((u) => {
      if (!u || typeof u !== 'object') return;
      const access = u.accessPermissionJson;
      if (access) {
        try {
          const parsed = typeof access === 'string' ? JSON.parse(access) : access;
          if (typeof parsed === 'string') {
            addRole(parsed);
          } else if (parsed && typeof parsed === 'object') {
            addRole(parsed.accessType || parsed.access || parsed.accessLevel || parsed.role);
          }
        } catch {
          if (typeof access === 'string' && !access.trim().startsWith('{')) {
            addRole(access);
          }
        }
      }
      addRole(u.accessType || u.access || u.accessLevel || u.role || u.userType);
    });
  }

  return Array.from(seen.values());
};

/**
 * Robustly compute the next sequential ID for any master list if upstream nextId is absent
 */
export const computeNextIdForList = (cacheKey, items = []) => {
  if (cacheKey === CACHE_KEYS.USER_LIST) return '0';
  if (!Array.isArray(items) || items.length === 0) return '1';
  let maxNum = 0;
  for (const it of items) {
    if (!it || typeof it !== 'object') continue;
    const rawId =
      it['Test Id'] ||
      it['Dept Id'] ||
      it['Profile Id'] ||
      it['Package Id'] ||
      it['Doct Id'] ||
      it['Refer Id'] ||
      it['Unit Id'] ||
      it['Method Id'] ||
      it['Sample Id'] ||
      it.testId ||
      it.deptId ||
      it.profileId ||
      it.packageId ||
      it.branchId ||
      it.userId ||
      it.id;
    if (rawId !== undefined && rawId !== null) {
      const num = parseInt(String(rawId).replace(/\D/g, ''), 10);
      if (!isNaN(num) && num > maxNum) {
        maxNum = num;
      }
    }
  }
  return maxNum > 0 ? String(maxNum + 1) : '1';
};

class MasterCacheService {
  constructor() {
    // 24 hours TTL (86400 seconds). Never auto-delete expired entries so failed refreshes preserve last-known data.
    this.cache = new NodeCache({
      stdTTL: config.cacheTtlSeconds,
      checkperiod: 600,
      deleteOnExpire: false,
    });
    this.metadata = new Map();
    this.lastKnownStore = new Map();
    this.inFlight = new Map();
  }

  /**
   * Returns true only if the key has valid non-expired data that has not been marked stale.
   */
  isCacheFresh(cacheKey) {
    const cached = this.cache.get(cacheKey);
    const meta = this.metadata.get(cacheKey);
    if (!Array.isArray(cached) || cached.length === 0 || !meta) return false;
    if (meta.needsRefresh) return false;
    const expiresAtMs = Number(meta.expiresAtMs || 0);
    return expiresAtMs > Date.now();
  }

  /**
   * Build standardized cache response from an existing preserved snapshot.
   */
  buildPreservedResponse(cacheKey, extra = {}) {
    const snapshot = this.lastKnownStore.get(cacheKey);
    const cached = this.cache.get(cacheKey);
    const data = Array.isArray(snapshot?.data) && snapshot.data.length > 0
      ? snapshot.data
      : (Array.isArray(cached) ? cached : []);
    const meta = snapshot || this.metadata.get(cacheKey) || {};
    const resolvedNextId =
      meta.nextId !== undefined && meta.nextId !== null
        ? String(meta.nextId)
        : computeNextIdForList(cacheKey, data);

    return {
      data,
      fromCache: true,
      cachedAt: meta.cachedAt || null,
      expiresAt: meta.expiresAt || null,
      itemCount: data.length,
      nextId: data.length > 0 ? resolvedNextId : null,
      signList: meta.signList || DEFAULT_SIGNATURES,
      ...(cacheKey === CACHE_KEYS.USER_LIST
        ? {
            accessLevels: extractAccessLevelsFromUserPayload(
              data,
              meta.accessLevels ? { accessLevels: meta.accessLevels } : null
            ),
          }
        : {}),
      ...extra,
    };
  }

  /**
   * Get list from cache if fresh (within 24h TTL), otherwise call upstream GetAPI to refresh ONLY this list.
   */
  async getList(cacheKey, forceRefresh = false, sid = null) {
    if (!forceRefresh && this.isCacheFresh(cacheKey)) {
      return this.buildPreservedResponse(cacheKey, { fromCache: true, refreshFailed: false });
    }

    if (this.inFlight.has(cacheKey)) {
      return await this.inFlight.get(cacheKey);
    }

    const fetchPromise = this.refreshList(cacheKey, sid);
    this.inFlight.set(cacheKey, fetchPromise);
    try {
      return await fetchPromise;
    } finally {
      this.inFlight.delete(cacheKey);
    }
  }

  /**
   * Fetch latest from upstream. Updates stored list ONLY on STATUS === 'SUCCESS'.
   * On any failure (failed status, session error, network error, no sid), ignores the failure
   * and keeps the previous master data list untouched.
   */
  async refreshList(cacheKey, sid = null) {
    const mapping = API_MAPPING[cacheKey];
    if (!mapping) {
      throw new Error(`Unknown cache key: ${cacheKey}`);
    }

    const activeSid = sid || null;

    if (!activeSid) {
      console.warn(`[Cache] Skipping upstream fetch for ${cacheKey}: no active upstream session ID (preserving existing data if any).`);
      return this.buildPreservedResponse(cacheKey, {
        refreshFailed: true,
        refreshMessage: 'No active upstream session ID',
      });
    }

    let items = [];
    let nextId = null;
    let signList = null;
    let accessLevels = null;
    let fetchSucceeded = false;
    let failureReason = '';

    try {
      console.log(`[Cache] Fetching fresh data from upstream for ${cacheKey} (${mapping.api})...`);
      const rawData = await upstreamService.get(mapping.api, {}, activeSid);
      const statusUpper = String(rawData?.STATUS || '').trim().toUpperCase();
      const statusCode = String(rawData?.StatusCode || '').trim();
      const isSuccess =
        rawData &&
        typeof rawData === 'object' &&
        !rawData.isSessionExpired &&
        statusUpper === 'SUCCESS' &&
        (!statusCode || statusCode === '0000');

      if (isSuccess) {
        const extracted = mapping.extract(rawData);
        if (Array.isArray(extracted)) {
          fetchSucceeded = true;
          items = extracted;
          if (cacheKey === CACHE_KEYS.USER_LIST) {
            const payloadKeys = rawData?.payLoadJSON && typeof rawData.payLoadJSON === 'object'
              ? Object.keys(rawData.payLoadJSON)
              : [];
            accessLevels = extractAccessLevelsFromUserPayload(items, rawData?.payLoadJSON, rawData);
            console.log(`[Cache] USER_LIST payLoadJSON keys: [${payloadKeys.join(', ')}], extracted roles: [${accessLevels.join(', ')}]`);
          }
          if (rawData?.payLoadJSON?.nextId !== undefined && rawData?.payLoadJSON?.nextId !== null) {
            nextId = String(rawData.payLoadJSON.nextId);
          }
          if (Array.isArray(rawData?.payLoadJSON?.signList) && rawData.payLoadJSON.signList.length > 0) {
            signList = rawData.payLoadJSON.signList.map((s) => ({
              id: String(s.Id ?? s.id ?? ''),
              Id: Number(s.Id ?? s.id ?? 0),
              name: s.Name ?? s.name ?? s.Post ?? s.designation ?? '',
              Name: s.Name ?? s.name ?? s.Post ?? s.designation ?? '',
              post: s.Post ?? s.post ?? s.designation ?? '',
              Post: s.Post ?? s.post ?? s.designation ?? '',
              designation: s.Post ?? s.post ?? s.designation ?? '',
              image: s['Sign Image Source'] ?? s.image ?? '',
              'Sign Image Source': s['Sign Image Source'] ?? s.image ?? '',
            }));
          }
        } else {
          failureReason = `Invalid payload structure for ${cacheKey}`;
          console.warn(`[Cache] ${failureReason}`);
        }
      } else {
        failureReason = rawData?.Message || rawData?.StatusCode || rawData?.STATUS || 'Upstream returned failed status';
        console.warn(`[Cache] Upstream refresh failed for ${cacheKey} (${failureReason}) — keeping existing master data list intact.`);
      }
    } catch (fetchErr) {
      failureReason = fetchErr.message || 'Upstream request error';
      console.warn(`[Cache] Upstream fetch error for ${cacheKey} (${failureReason}) — keeping existing master data list intact.`);
    }

    // Strictly ignore any failed refresh and preserve existing master data list intact
    if (!fetchSucceeded) {
      return this.buildPreservedResponse(cacheKey, {
        refreshFailed: true,
        refreshMessage: failureReason || 'Refresh failed; existing master list preserved',
      });
    }

    if (!signList && (cacheKey === CACHE_KEYS.DEPT_LIST || cacheKey === CACHE_KEYS.TEMPLATE_LIST)) {
      signList = DEFAULT_SIGNATURES;
    }

    // Template metadata: merge any locally assigned or saved template signatures and rates (Standard, Special 1, Special 2)
    if (cacheKey === CACHE_KEYS.TEMPLATE_LIST && Array.isArray(items) && items.length > 0) {
      const prevItems = this.lastKnownStore.get(CACHE_KEYS.TEMPLATE_LIST)?.data || this.cache.get(CACHE_KEYS.TEMPLATE_LIST) || [];
      const prevMap = new Map();
      if (Array.isArray(prevItems)) {
        prevItems.forEach((p) => {
          const k = String(p.templatesId || p.reportId || p.id || '').toUpperCase();
          prevMap.set(k, p);
        });
      }
      items = items.map((t) => {
        const k = String(t.templatesId || t.reportId || t.id || '').toUpperCase();
        const prev = prevMap.get(k) || {};
        return {
          ...prev,
          ...t,
          price: t.price || prev.price || prev.Rate || prev.rate || '0',
          Rate: t.price || prev.price || prev.Rate || prev.rate || '0',
          rate: t.price || prev.price || prev.Rate || prev.rate || '0',
          price1: t.price1 !== undefined ? t.price1 : (prev.price1 || prev.Rate1 || prev.rate1 || ''),
          Rate1: t.price1 !== undefined ? t.price1 : (prev.price1 || prev.Rate1 || prev.rate1 || ''),
          rate1: t.price1 !== undefined ? t.price1 : (prev.price1 || prev.Rate1 || prev.rate1 || ''),
          price2: t.price2 !== undefined ? t.price2 : (prev.price2 || prev.Rate2 || prev.rate2 || ''),
          Rate2: t.price2 !== undefined ? t.price2 : (prev.price2 || prev.Rate2 || prev.rate2 || ''),
          rate2: t.price2 !== undefined ? t.price2 : (prev.price2 || prev.Rate2 || prev.rate2 || ''),
          sign: t.sign || prev.sign || '',
          shortName: String(t.shortName ?? t['Short Name'] ?? t.shortname ?? prev.shortName ?? prev['Short Name'] ?? '').trim().slice(0, 10),
          'Short Name': String(t.shortName ?? t['Short Name'] ?? t.shortname ?? prev.shortName ?? prev['Short Name'] ?? '').trim().slice(0, 10),
          Vowel: String(t.Vowel ?? t.vowel ?? prev.Vowel ?? prev.vowel ?? 'CITRT').trim().toUpperCase() || 'CITRT',
          vowel: String(t.Vowel ?? t.vowel ?? prev.Vowel ?? prev.vowel ?? 'CITRT').trim().toUpperCase() || 'CITRT',
        };
      });
    }

    if (nextId === null || nextId === undefined) {
      nextId = computeNextIdForList(cacheKey, items);
    }

    const nowMs = Date.now();
    const expiresAtMs = nowMs + config.cacheTtlSeconds * 1000;
    const nowIso = new Date(nowMs).toISOString();
    const expiresIso = new Date(expiresAtMs).toISOString();

    const resolvedAccessLevels =
      cacheKey === CACHE_KEYS.USER_LIST
        ? (accessLevels || extractAccessLevelsFromUserPayload(items))
        : undefined;

    const metaRecord = {
      cachedAt: nowIso,
      expiresAt: expiresIso,
      expiresAtMs,
      needsRefresh: false,
      api: mapping.api,
      itemCount: items.length,
      nextId: nextId || null,
      signList: signList || DEFAULT_SIGNATURES,
      ...(resolvedAccessLevels ? { accessLevels: resolvedAccessLevels } : {}),
    };

    // Update active cache and durable last-known-good store
    this.cache.set(cacheKey, items, 0);
    this.metadata.set(cacheKey, metaRecord);
    this.lastKnownStore.set(cacheKey, {
      ...metaRecord,
      data: items,
    });

    return {
      data: items,
      fromCache: false,
      refreshFailed: false,
      cachedAt: nowIso,
      expiresAt: expiresIso,
      itemCount: items.length,
      nextId: nextId || null,
      signList: signList || DEFAULT_SIGNATURES,
      ...(resolvedAccessLevels ? { accessLevels: resolvedAccessLevels } : {}),
    };
  }

  /**
   * Mark a specific list as needing refresh on next read WITHOUT wiping its preserved data.
   */
  async invalidate(cacheKey) {
    const existingMeta = this.metadata.get(cacheKey);
    if (existingMeta) {
      this.metadata.set(cacheKey, {
        ...existingMeta,
        needsRefresh: true,
        expiresAtMs: 0,
      });
    }
    console.log(`[Cache] Marked ${cacheKey} for refresh (existing data preserved until upstream succeeds).`);
  }

  /**
   * Mark stale and immediately attempt upstream refresh for that single list.
   */
  async invalidateAndRefresh(cacheKey, sid = null) {
    await this.invalidate(cacheKey);
    return await this.refreshList(cacheKey, sid);
  }

  /**
   * Flush all cached master lists and metadata (explicit full reset)
   */
  clearAll() {
    this.cache.flushAll();
    this.metadata.clear();
    this.lastKnownStore.clear();
    console.log('[Cache] Cleared all master catalog cache entries.');
  }

  /**
   * Pre-warm master lists from upstream safely (never wipes existing data if any call fails).
   */
  async warmAllCaches(sid = null, { onlyMissingOrExpired = false } = {}) {
    if (!sid) {
      console.log('[Cache] Master cache awaiting authenticated lab session.');
      return;
    }

    console.log(`[Cache] ${onlyMissingOrExpired ? 'Warming missing/expired' : 'Refreshing all'} master lists from upstream (24h TTL)...`);
    const keys = Object.values(CACHE_KEYS);
    for (const key of keys) {
      try {
        await this.getList(key, !onlyMissingOrExpired, sid);
      } catch (err) {
        console.warn(`[Cache] Pre-warm failed for ${key}:`, err.message);
      }
    }
    console.log('[Cache] Master lists sync completed.');
  }

  /**
   * Get status & metadata of all cached items
   */
  getCacheStats() {
    const stats = {};
    for (const [key, mapping] of Object.entries(API_MAPPING)) {
      const meta = this.metadata.get(key) || {};
      const snapshot = this.lastKnownStore.get(key);
      const cachedData = snapshot?.data || this.cache.get(key);
      const expiresAtMs = Number(meta.expiresAtMs || 0);
      const ttlMs = expiresAtMs > Date.now() ? expiresAtMs - Date.now() : 0;
      const isFresh = this.isCacheFresh(key);

      stats[key] = {
        isCached: Array.isArray(cachedData) && cachedData.length > 0,
        isFresh,
        api: mapping.api,
        cachedAt: meta.cachedAt || null,
        expiresAt: meta.expiresAt || null,
        ttlRemainingSeconds: Math.floor(ttlMs / 1000),
        itemCount: Array.isArray(cachedData) ? cachedData.length : 0,
      };
    }
    return stats;
  }
}

export const cacheService = new MasterCacheService();
