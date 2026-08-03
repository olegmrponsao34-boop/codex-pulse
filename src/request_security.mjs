function normalizeHttpOrigin(value) {
  if (typeof value !== 'string' || !value.trim()) return null;
  try {
    const url = new URL(value.trim());
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return null;
    return url.origin;
  } catch {
    return null;
  }
}

export function parseAllowedMutationOrigins(value) {
  const entries = Array.isArray(value) ? value : String(value ?? '').split(',');
  const origins = new Set();
  for (const entry of entries) {
    const origin = normalizeHttpOrigin(entry);
    if (origin) origins.add(origin);
  }
  return origins;
}

export function isAllowedMutationOrigin(value, allowedOrigins) {
  const origin = normalizeHttpOrigin(value);
  return Boolean(origin && allowedOrigins.has(origin));
}
