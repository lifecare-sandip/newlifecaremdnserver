import { useState, useEffect, useCallback, useMemo } from 'react';
import { useAuth } from '../context/context.auth.jsx';
import { filterSmartPromptSuggestions } from '../utils/smartPromptUtils.js';

const PROMPT_TIMEOUT_MS = 30000;
const promptBatchCache = new Map();
const inFlightPromptRequests = new Map();

const resolveBatchEndpoint = (cfg) => {
  const raw = String(cfg?.endpoint || cfg?.apiUrl || '').trim().replace(/\/+$/, '');
  if (!raw) return '';
  return raw.toLowerCase().endsWith('/api/prompts/batch')
    ? raw
    : `${raw}/api/prompts/batch`;
};

const normalizeTestNames = (testNames = []) => {
  if (!Array.isArray(testNames)) return [];
  return Array.from(new Set(testNames.map((n) => String(n || '').trim()).filter(Boolean)));
};

/**
 * Triggers a single fail-safe batch prompt fetch (deduplicated & cached in memory)
 * so Result Entry prefetching and ResultsEntry share the exact same HTTP call.
 */
export function prefetchSmartPrompts(promptConfig, testNames = [], refreshPromptToken = null, signal = null) {
  const uniqueTestNames = normalizeTestNames(testNames);
  if (uniqueTestNames.length === 0) {
    return Promise.resolve({ key: '', map: {} });
  }

  const namesKey = JSON.stringify(uniqueTestNames);
  const initialEndpoint = resolveBatchEndpoint(promptConfig);
  const initialToken = String(promptConfig?.token || '').trim();
  const cacheKey = `${initialEndpoint || 'pending'}|${namesKey}`;

  if (initialEndpoint && promptBatchCache.has(cacheKey)) {
    return Promise.resolve({ key: cacheKey, map: promptBatchCache.get(cacheKey) });
  }

  if (inFlightPromptRequests.has(cacheKey)) {
    return inFlightPromptRequests.get(cacheKey);
  }

  const execute = async () => {
    let batchEndpoint = initialEndpoint;
    let activeToken = initialToken;

    if ((!batchEndpoint || !activeToken) && typeof refreshPromptToken === 'function') {
      const refreshed = await refreshPromptToken();
      batchEndpoint = resolveBatchEndpoint(refreshed);
      activeToken = String(refreshed?.token || '').trim();
    }

    if (!batchEndpoint || !activeToken) {
      return { key: cacheKey, map: {} };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), PROMPT_TIMEOUT_MS);
    const onExternalAbort = () => controller.abort();
    if (signal) {
      if (signal.aborted) controller.abort();
      else signal.addEventListener('abort', onExternalAbort, { once: true });
    }

    const postBatch = async (tok, retried = false) => {
      const res = await fetch(batchEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json; charset=UTF-8' },
        body: JSON.stringify({ token: tok, testNames: uniqueTestNames }),
        signal: controller.signal,
      });

      if (res.status === 401 && !retried && typeof refreshPromptToken === 'function') {
        const refreshed = await refreshPromptToken();
        const nextTok = String(refreshed?.token || '').trim();
        if (nextTok && !controller.signal.aborted) {
          return await postBatch(nextTok, true);
        }
        return {};
      }

      if (!res.ok) return {};
      const data = await res.json();
      return data && typeof data === 'object' ? data : {};
    };

    try {
      const data = await postBatch(activeToken);
      const resolvedKey = `${batchEndpoint}|${namesKey}`;
      promptBatchCache.set(resolvedKey, data);
      return { key: resolvedKey, map: data };
    } catch {
      return { key: cacheKey, map: {} };
    } finally {
      clearTimeout(timer);
      if (signal) signal.removeEventListener('abort', onExternalAbort);
      inFlightPromptRequests.delete(cacheKey);
    }
  };

  const promise = execute();
  inFlightPromptRequests.set(cacheKey, promise);
  return promise;
}

/**
 * React hook for Multi-Lab Smart Result Prompt API v3.1.
 * Reuses prefetched batch map or performs 1 fail-safe batch fetch when testNames load,
 * then serves 0ms synchronous autocomplete suggestions in memory.
 */
export function useSmartPrompts(testNames = []) {
  const { promptConfig, refreshPromptToken } = useAuth();
  const [promptState, setPromptState] = useState({ key: '', map: {} });

  const uniqueTestNames = useMemo(() => normalizeTestNames(testNames), [testNames]);
  const namesKey = useMemo(() => JSON.stringify(uniqueTestNames), [uniqueTestNames]);
  const batchEndpoint = resolveBatchEndpoint(promptConfig);
  const activeFetchKey =
    uniqueTestNames.length > 0 ? `${batchEndpoint || 'pending'}|${namesKey}` : '';

  useEffect(() => {
    if (!activeFetchKey) return;

    const controller = new AbortController();
    prefetchSmartPrompts(promptConfig, uniqueTestNames, refreshPromptToken, controller.signal).then(
      (result) => {
        if (!controller.signal.aborted && result) {
          setPromptState({ key: activeFetchKey, map: result.map || {} });
        }
      }
    );

    return () => {
      controller.abort();
    };
  }, [activeFetchKey, promptConfig, uniqueTestNames, refreshPromptToken]);

  const promptMap = useMemo(() => {
    if (!activeFetchKey) return {};
    if (promptState.key === activeFetchKey) return promptState.map;
    if (promptBatchCache.has(activeFetchKey)) return promptBatchCache.get(activeFetchKey);
    return {};
  }, [activeFetchKey, promptState]);

  const getSuggestions = useCallback(
    (testName, currentValue) => filterSmartPromptSuggestions(promptMap, testName, currentValue),
    [promptMap]
  );

  return { promptMap, getSuggestions };
}
