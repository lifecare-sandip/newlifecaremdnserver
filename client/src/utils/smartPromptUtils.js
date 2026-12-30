const NUMERIC_PREFIX_REGEX = /^[<>≤≥+-]?\s*\d/;

/**
 * Pure 0ms local suggestion filter implementing Smart Result Prompt API v3.1 UX rules:
 * 1. Open on Focus: empty value returns full list for the testName
 * 2. Instant Numeric Auto-Hide: values starting with a digit or comparison operator hide suggestions immediately
 * 3. Substring Filter: case-insensitive substring match against cached phrases
 */
export const filterSmartPromptSuggestions = (promptMap, testName, currentValue) => {
  if (!promptMap || typeof promptMap !== 'object' || !testName) return [];

  let list = promptMap[testName];
  if (!Array.isArray(list)) {
    const cleanName = String(testName).trim();
    list = promptMap[cleanName];
    if (!Array.isArray(list)) {
      const lowerTarget = cleanName.toLowerCase();
      const matchedKey = Object.keys(promptMap).find((k) => k.trim().toLowerCase() === lowerTarget);
      list = matchedKey ? promptMap[matchedKey] : [];
    }
  }

  if (!Array.isArray(list) || list.length === 0) return [];

  const val = String(currentValue || '').trim();
  if (NUMERIC_PREFIX_REGEX.test(val)) return [];
  if (!val) return list;

  const q = val.toLowerCase();
  return list.filter((item) => String(item).toLowerCase().includes(q));
};
