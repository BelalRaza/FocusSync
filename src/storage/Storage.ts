// Storage - MMKV wrapper with typed accessors

import { createMMKV, MMKV } from 'react-native-mmkv';
import { SessionState, FocusEvent } from '../types';
import { STORAGE_KEYS } from '../types/config';

// Create MMKV instance using the factory function
const storage_instance: MMKV = createMMKV({ id: 'focussync-storage' });

// Recent session info for home screen
export interface RecentSession {
  id: string;
  name: string;
  code: string;
  lastJoinedAt: number;
  isHost: boolean;
}

/**
 * Storage utility with typed accessors
 */
export const storage = {
  // Session State
  setSessionState(sessionId: string, state: SessionState): void {
    const key = STORAGE_KEYS.SESSION_STATE_PREFIX + sessionId;
    storage_instance.set(key, JSON.stringify(state));
  },

  getSessionState(sessionId: string): SessionState | null {
    const key = STORAGE_KEYS.SESSION_STATE_PREFIX + sessionId;
    const data = storage_instance.getString(key);
    if (!data) return null;
    try {
      return JSON.parse(data);
    } catch {
      return null;
    }
  },

  deleteSessionState(sessionId: string): void {
    const key = STORAGE_KEYS.SESSION_STATE_PREFIX + sessionId;
    storage_instance.remove(key);
  },

  // Pending Events
  setPendingEvents(sessionId: string, events: FocusEvent[]): void {
    const key = STORAGE_KEYS.PENDING_EVENTS_PREFIX + sessionId;
    storage_instance.set(key, JSON.stringify(events));
  },

  getPendingEvents(sessionId: string): FocusEvent[] {
    const key = STORAGE_KEYS.PENDING_EVENTS_PREFIX + sessionId;
    const data = storage_instance.getString(key);
    if (!data) return [];
    try {
      return JSON.parse(data);
    } catch {
      return [];
    }
  },

  deletePendingEvents(sessionId: string): void {
    const key = STORAGE_KEYS.PENDING_EVENTS_PREFIX + sessionId;
    storage_instance.remove(key);
  },

  // Applied Event IDs
  setAppliedEventIds(sessionId: string, ids: string[]): void {
    const key = STORAGE_KEYS.APPLIED_EVENT_IDS_PREFIX + sessionId;
    storage_instance.set(key, JSON.stringify(ids));
  },

  getAppliedEventIds(sessionId: string): Set<string> {
    const key = STORAGE_KEYS.APPLIED_EVENT_IDS_PREFIX + sessionId;
    const data = storage_instance.getString(key);
    if (!data) return new Set();
    try {
      const arr = JSON.parse(data);
      return new Set(arr);
    } catch {
      return new Set();
    }
  },

  deleteAppliedEventIds(sessionId: string): void {
    const key = STORAGE_KEYS.APPLIED_EVENT_IDS_PREFIX + sessionId;
    storage_instance.remove(key);
  },

  // User ID
  setLastUserId(userId: string): void {
    storage_instance.set(STORAGE_KEYS.LAST_USER_ID, userId);
  },

  getLastUserId(): string | null {
    return storage_instance.getString(STORAGE_KEYS.LAST_USER_ID) ?? null;
  },

  // User Name
  setLastUserName(userName: string): void {
    storage_instance.set(STORAGE_KEYS.LAST_USER_NAME, userName);
  },

  getLastUserName(): string | null {
    return storage_instance.getString(STORAGE_KEYS.LAST_USER_NAME) ?? null;
  },

  // Recent Sessions
  setRecentSessions(sessions: RecentSession[]): void {
    storage_instance.set(STORAGE_KEYS.RECENT_SESSIONS, JSON.stringify(sessions));
  },

  getRecentSessions(): RecentSession[] {
    const data = storage_instance.getString(STORAGE_KEYS.RECENT_SESSIONS);
    if (!data) return [];
    try {
      return JSON.parse(data);
    } catch {
      return [];
    }
  },

  addRecentSession(session: RecentSession): void {
    const sessions = this.getRecentSessions();
    
    // Remove if already exists
    const filtered = sessions.filter((s) => s.id !== session.id);
    
    // Add to front
    filtered.unshift(session);
    
    // Keep only last 10
    const limited = filtered.slice(0, 10);
    
    this.setRecentSessions(limited);
  },

  removeRecentSession(sessionId: string): void {
    const sessions = this.getRecentSessions();
    const filtered = sessions.filter((s) => s.id !== sessionId);
    this.setRecentSessions(filtered);
  },

  removeRecentSessionByCode(code: string): void {
    const sessions = this.getRecentSessions();
    const filtered = sessions.filter((s) => s.code !== code);
    this.setRecentSessions(filtered);
  },

  // Clear all session data
  clearSessionData(sessionId: string): void {
    this.deleteSessionState(sessionId);
    this.deletePendingEvents(sessionId);
    this.deleteAppliedEventIds(sessionId);
  },

  // Clear all storage
  clearAll(): void {
    storage_instance.clearAll();
  },
};

export default storage;
