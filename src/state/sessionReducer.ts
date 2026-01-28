// Session Reducer - Central state management with optimistic updates

import {
  FocusEvent,
  SessionState,
  SessionStateWithMeta,
} from '../types';
import { applyEvent, applyEvents } from '../engine/eventEngine';
import { rebaseEvents, filterPendingEvents } from '../engine/conflictResolver';

// Action types
export type SessionAction =
  | { type: 'APPLY_EVENT'; event: FocusEvent; source: 'local' | 'server' }
  | { type: 'CONFIRM_EVENT'; eventId: string; serverVersion: number }
  | { type: 'REJECT_EVENT'; eventId: string; reason: string }
  | { type: 'REBASE_PENDING'; serverState: SessionState; serverVersion: number }
  | { type: 'HYDRATE_STATE'; state: SessionStateWithMeta }
  | { type: 'RECEIVE_FULL_STATE'; state: SessionState }
  | { type: 'CLEAR_SESSION' };

// Initial state
export const initialSessionState: SessionStateWithMeta = {
  session: null,
  pendingEvents: [],
  appliedEventIds: new Set<string>(),
  lastConfirmedVersion: 0,
};

/**
 * Session reducer - handles all state transitions
 */
export function sessionReducer(
  state: SessionStateWithMeta,
  action: SessionAction
): SessionStateWithMeta {
  switch (action.type) {
    case 'APPLY_EVENT': {
      const { event, source } = action;

      // Apply the event to get new session state
      const result = applyEvent(
        state.session,
        event,
        new Set(state.appliedEventIds)
      );

      if (!result.applied) {
        // Event was already applied or invalid
        return state;
      }

      // Update applied event IDs
      const newAppliedEventIds = new Set(state.appliedEventIds);
      newAppliedEventIds.add(event.id);

      if (source === 'local') {
        // Optimistic update - add to pending events
        return {
          ...state,
          session: result.state,
          pendingEvents: [...state.pendingEvents, event],
          appliedEventIds: newAppliedEventIds,
        };
      } else {
        // Server event - filter out conflicting pending events
        const filteredPending = filterPendingEvents(
          state.pendingEvents,
          new Set([event.id]),
          event
        );

        return {
          ...state,
          session: result.state,
          pendingEvents: filteredPending,
          appliedEventIds: newAppliedEventIds,
          lastConfirmedVersion: result.state?.version ?? state.lastConfirmedVersion,
        };
      }
    }

    case 'CONFIRM_EVENT': {
      const { eventId, serverVersion } = action;

      // Remove confirmed event from pending
      const newPendingEvents = state.pendingEvents.filter(
        (e) => e.id !== eventId
      );

      // Update session version
      const newSession = state.session
        ? { ...state.session, version: serverVersion }
        : null;

      return {
        ...state,
        session: newSession,
        pendingEvents: newPendingEvents,
        lastConfirmedVersion: serverVersion,
      };
    }

    case 'REJECT_EVENT': {
      const { eventId } = action;

      // Remove rejected event from pending
      const rejectedEvent = state.pendingEvents.find((e) => e.id === eventId);
      if (!rejectedEvent) {
        return state;
      }

      const newPendingEvents = state.pendingEvents.filter(
        (e) => e.id !== eventId
      );

      // We need to recalculate state without the rejected event
      // Start from last confirmed state and reapply valid pending events
      // For simplicity, we just remove it and keep current state
      // A more robust solution would replay from a checkpoint

      return {
        ...state,
        pendingEvents: newPendingEvents,
      };
    }

    case 'REBASE_PENDING': {
      const { serverState, serverVersion } = action;

      // Rebase pending events against new server state
      const rebasedEvents = rebaseEvents(
        state.pendingEvents,
        serverVersion,
        serverState
      );

      // Apply rebased events to server state
      const newAppliedIds = new Set(state.appliedEventIds);
      const { state: newState } = applyEvents(
        serverState,
        rebasedEvents,
        newAppliedIds
      );

      return {
        session: newState,
        pendingEvents: rebasedEvents,
        appliedEventIds: newAppliedIds,
        lastConfirmedVersion: serverVersion,
      };
    }

    case 'HYDRATE_STATE': {
      return action.state;
    }

    case 'RECEIVE_FULL_STATE': {
      const { state: serverState } = action;

      // Clear pending events and use server state as source of truth
      // Reapply any pending events that are still valid
      const rebasedEvents = rebaseEvents(
        state.pendingEvents,
        serverState.version,
        serverState
      );

      // Apply rebased events
      const newAppliedIds = new Set<string>();
      // Add all event IDs from server state (we don't have them, so use empty set)
      const { state: newState } = applyEvents(
        serverState,
        rebasedEvents,
        newAppliedIds
      );

      return {
        session: newState ?? serverState,
        pendingEvents: rebasedEvents,
        appliedEventIds: newAppliedIds,
        lastConfirmedVersion: serverState.version,
      };
    }

    case 'CLEAR_SESSION': {
      return initialSessionState;
    }

    default:
      return state;
  }
}

/**
 * Create a store-like interface for the reducer
 */
export function createSessionStore(initialState = initialSessionState) {
  let state = initialState;
  const listeners: Set<(state: SessionStateWithMeta) => void> = new Set();

  return {
    getState: () => state,
    dispatch: (action: SessionAction) => {
      state = sessionReducer(state, action);
      listeners.forEach((listener) => listener(state));
    },
    subscribe: (listener: (state: SessionStateWithMeta) => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
