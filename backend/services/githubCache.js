import { env } from '../config/env.js';
const cache = new Map();
export function cached(key) {
  const hit = cache.get(key);
  if (hit && hit.until > Date.now()) return hit.data;
  cache.delete(key);
}
export function remember(key, data) {
  if (!env.GITHUB_CACHE_TTL_SECONDS || !env.GITHUB_CACHE_MAX_ENTRIES) return;
  if (cache.size >= env.GITHUB_CACHE_MAX_ENTRIES) cache.delete(cache.keys().next().value);
  cache.set(key, { until: Date.now() + env.GITHUB_CACHE_TTL_SECONDS * 1000, data });
}
