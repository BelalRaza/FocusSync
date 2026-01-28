// Persistence Hooks - React hooks for auto-saving and rehydration

import { useEffect, useRef, useCallback } from 'react';
import { SessionStateWithMeta } from '../types';
import { storage } from '../storage/Storage';
import { PERSISTENCE_CONFIG } from '../types/config';
import { getAppStateManager } from './AppStateManager';

/**
 * Hook for auto-saving state on changes (debounced)
 */
export function useAutoPersist(
  state: SessionStateWithMeta,
  sessionId: string | null
): void {
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSavedRef = useRef<string>('');

  useEffect(() => {
    if (!sessionId || !state.session) {
      return;
    }

    // Create a hash of the state to detect actual changes
    const stateHash = JSON.stringify({
      session: state.session,
      pendingEvents: state.pendingEvents.map((e) => e.id),
    });

    // Skip if nothing changed
    if (stateHash === lastSavedRef.current) {
      return;
    }

    // Clear previous timeout
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }

    // Schedule save with debounce
    timeoutRef.current = setTimeout(() => {
      storage.setSessionState(sessionId, state.session!);
      storage.setPendingEvents(sessionId, state.pendingEvents);
      storage.setAppliedEventIds(
        sessionId,
        Array.from(state.appliedEventIds)
      );
      lastSavedRef.current = stateHash;
      console.log('State persisted to storage');
    }, PERSISTENCE_CONFIG.DEBOUNCE_MS);

    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, [state, sessionId]);

  // Also save immediately when app goes to background
  useEffect(() => {
    const appStateManager = getAppStateManager();

    const unsubscribe = appStateManager.onBackground(() => {
      if (sessionId && state.session) {
        // Cancel debounce and save immediately
        if (timeoutRef.current) {
          clearTimeout(timeoutRef.current);
        }

        storage.setSessionState(sessionId, state.session);
        storage.setPendingEvents(sessionId, state.pendingEvents);
        storage.setAppliedEventIds(
          sessionId,
          Array.from(state.appliedEventIds)
        );
        console.log('State persisted on background');
      }
    });

    return unsubscribe;
  }, [state, sessionId]);
}

/**
 * Hook for rehydrating state on mount
 */
export function useStateRehydration(
  sessionId: string | null
): SessionStateWithMeta | null {
  const rehydratedRef = useRef<SessionStateWithMeta | null>(null);

  if (!sessionId) {
    return null;
  }

  // Only rehydrate once
  if (rehydratedRef.current) {
    return rehydratedRef.current;
  }

  const session = storage.getSessionState(sessionId);
  if (!session) {
    return null;
  }

  const pendingEvents = storage.getPendingEvents(sessionId);
  const appliedEventIds = storage.getAppliedEventIds(sessionId);

  const state: SessionStateWithMeta = {
    session,
    pendingEvents,
    appliedEventIds,
    lastConfirmedVersion: session.version,
  };

  rehydratedRef.current = state;
  return state;
}

/**
 * Hook to save user preferences
 */
export function useUserPreferences() {
  const saveUser = useCallback((userId: string, userName: string) => {
    storage.setLastUserId(userId);
    storage.setLastUserName(userName);
  }, []);

  const loadUser = useCallback(() => {
    return {
      userId: storage.getLastUserId(),
      userName: storage.getLastUserName(),
    };
  }, []);

  return { saveUser, loadUser };
}

/**
 * Hook for recent sessions management
 */
export function useRecentSessions() {
  const getRecentSessions = useCallback(() => {
    return storage.getRecentSessions();
  }, []);

  const addRecentSession = useCallback(
    (session: {
      id: string;
      name: string;
      code: string;
      isHost: boolean;
    }) => {
      storage.addRecentSession({
        ...session,
        lastJoinedAt: Date.now(),
      });
    },
    []
  );

  const removeRecentSession = useCallback((sessionId: string) => {
    storage.removeRecentSession(sessionId);
  }, []);

  return { getRecentSessions, addRecentSession, removeRecentSession };
}

/**
 * Hook for cleanup on session end
 */
export function useSessionCleanup() {
  const cleanupSession = useCallback((sessionId: string) => {
    storage.clearSessionData(sessionId);
  }, []);

  return { cleanupSession };
}
