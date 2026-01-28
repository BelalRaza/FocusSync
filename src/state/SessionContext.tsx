// Session Context - React Context provider for session state

import React, {
  createContext,
  useContext,
  useReducer,
  useCallback,
  useMemo,
  ReactNode,
} from 'react';
import {
  FocusEvent,
  SessionState,
  SessionStateWithMeta,
  Participant,
  EventType,
  EventPayloadMap,
} from '../types';
import {
  sessionReducer,
  initialSessionState,
  SessionAction,
} from './sessionReducer';
import { createEvent } from '../engine/eventEngine';
import { validateEvent } from '../engine/validator';

// Context value interface
interface SessionContextValue {
  // State
  state: SessionStateWithMeta;
  session: SessionState | null;
  pendingCount: number;
  isConnected: boolean;
  participants: Participant[];

  // Actions
  dispatch: (action: SessionAction) => void;
  dispatchOptimistic: (event: FocusEvent) => boolean;
  createAndDispatchEvent: <T extends EventType>(
    type: T,
    payload: EventPayloadMap[T]
  ) => FocusEvent | null;

  // Connection state (set by SyncManager)
  setConnected: (connected: boolean) => void;

  // User info
  userId: string | null;
  setUserId: (id: string) => void;
}

// Create context with undefined default
const SessionContext = createContext<SessionContextValue | undefined>(
  undefined
);

// Provider props
interface SessionProviderProps {
  children: ReactNode;
  initialUserId?: string;
  onEventCreated?: (event: FocusEvent) => void;
}

/**
 * Session Provider Component
 */
export function SessionProvider({
  children,
  initialUserId,
  onEventCreated,
}: SessionProviderProps) {
  // Main state reducer
  const [state, dispatch] = useReducer(sessionReducer, initialSessionState);

  // Connection state
  const [isConnected, setConnected] = React.useState(false);

  // User ID state
  const [userId, setUserId] = React.useState<string | null>(
    initialUserId ?? null
  );

  /**
   * Dispatch an event optimistically (apply locally first)
   * Returns true if event was valid and applied
   */
  const dispatchOptimistic = useCallback(
    (event: FocusEvent): boolean => {
      // Validate event before applying
      const validation = validateEvent(event, state.session);
      if (!validation.valid) {
        console.warn('Event validation failed:', validation.reason);
        return false;
      }

      dispatch({ type: 'APPLY_EVENT', event, source: 'local' });
      return true;
    },
    [state.session]
  );

  /**
   * Create an event and dispatch it optimistically
   */
  const createAndDispatchEvent = useCallback(
    <T extends EventType>(
      type: T,
      payload: EventPayloadMap[T]
    ): FocusEvent | null => {
      if (!userId || !state.session) {
        console.warn('Cannot create event: missing userId or session');
        return null;
      }

      const event = createEvent(
        type,
        payload,
        state.session.id,
        userId,
        state.session.version
      );

      const applied = dispatchOptimistic(event);
      if (applied) {
        // Forward event to sync manager for server sync
        onEventCreated?.(event);
        return event;
      }
      return null;
    },
    [userId, state.session, dispatchOptimistic, onEventCreated]
  );

  // Derive participants list from state
  const participants = useMemo(() => {
    if (!state.session) return [];
    return Object.values(state.session.participants);
  }, [state.session]);

  // Context value
  const value = useMemo<SessionContextValue>(
    () => ({
      state,
      session: state.session,
      pendingCount: state.pendingEvents.length,
      isConnected,
      participants,
      dispatch,
      dispatchOptimistic,
      createAndDispatchEvent,
      setConnected,
      userId,
      setUserId,
    }),
    [
      state,
      isConnected,
      participants,
      dispatchOptimistic,
      createAndDispatchEvent,
      userId,
    ]
  );

  return (
    <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
  );
}

/**
 * Hook to access session context
 */
export function useSession(): SessionContextValue {
  const context = useContext(SessionContext);
  if (!context) {
    throw new Error('useSession must be used within a SessionProvider');
  }
  return context;
}

/**
 * Hook to get just the session state (for components that only read)
 */
export function useSessionState(): SessionState | null {
  const { session } = useSession();
  return session;
}

/**
 * Hook to get timer state
 */
export function useTimer() {
  const { session } = useSession();
  return session?.timer ?? null;
}

/**
 * Hook to get participants
 */
export function useParticipants() {
  const { participants } = useSession();
  return participants;
}

/**
 * Hook to check if current user is host
 */
export function useIsHost() {
  const { session, userId } = useSession();
  if (!session || !userId) return false;
  return session.hostId === userId;
}

/**
 * Hook to get pending events count
 */
export function usePendingCount() {
  const { pendingCount } = useSession();
  return pendingCount;
}

/**
 * Hook to get connection status
 */
export function useConnectionStatus() {
  const { isConnected } = useSession();
  return isConnected;
}
