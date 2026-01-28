// Event Cache - Persists events before sending (survives crashes)

import { createMMKV, MMKV } from 'react-native-mmkv';
import { FocusEvent } from '../types';
import { PERSISTENCE_CONFIG } from '../types/config';

const CACHE_KEY = 'event_cache';

// Separate MMKV instance for event cache
const cacheStorage: MMKV = createMMKV({ id: 'event-cache' });

interface CachedEvent {
  event: FocusEvent;
  cachedAt: number;
}

/**
 * Cache an event before sending (for crash recovery)
 */
export function cacheEvent(event: FocusEvent): void {
  const cached = getCachedEventsRaw();
  
  // Don't duplicate
  if (cached.some((c) => c.event.id === event.id)) {
    return;
  }

  cached.push({
    event,
    cachedAt: Date.now(),
  });

  // Limit cache size
  const limited = cached.slice(-PERSISTENCE_CONFIG.MAX_CACHED_EVENTS);
  
  cacheStorage.set(CACHE_KEY, JSON.stringify(limited));
}

/**
 * Remove an event from cache (after confirmed)
 */
export function removeCachedEvent(eventId: string): void {
  const cached = getCachedEventsRaw();
  const filtered = cached.filter((c) => c.event.id !== eventId);
  cacheStorage.set(CACHE_KEY, JSON.stringify(filtered));
}

/**
 * Get all cached events
 */
export function getCachedEvents(): FocusEvent[] {
  return getCachedEventsRaw().map((c) => c.event);
}

/**
 * Get cached events for a specific session
 */
export function getCachedEventsForSession(sessionId: string): FocusEvent[] {
  return getCachedEventsRaw()
    .filter((c) => c.event.sessionId === sessionId)
    .map((c) => c.event);
}

/**
 * Clear all cached events
 */
export function clearEventCache(): void {
  cacheStorage.remove(CACHE_KEY);
}

/**
 * Clear cached events for a specific session
 */
export function clearEventCacheForSession(sessionId: string): void {
  const cached = getCachedEventsRaw();
  const filtered = cached.filter((c) => c.event.sessionId !== sessionId);
  cacheStorage.set(CACHE_KEY, JSON.stringify(filtered));
}

/**
 * Get raw cached events with metadata
 */
function getCachedEventsRaw(): CachedEvent[] {
  const data = cacheStorage.getString(CACHE_KEY);
  if (!data) return [];
  try {
    return JSON.parse(data);
  } catch {
    return [];
  }
}

/**
 * Remove old cached events (older than specified ms)
 */
export function pruneOldEvents(maxAgeMs: number = 24 * 60 * 60 * 1000): void {
  const cached = getCachedEventsRaw();
  const now = Date.now();
  const filtered = cached.filter((c) => now - c.cachedAt < maxAgeMs);
  cacheStorage.set(CACHE_KEY, JSON.stringify(filtered));
}

/**
 * Get count of cached events
 */
export function getCachedEventCount(): number {
  return getCachedEventsRaw().length;
}
