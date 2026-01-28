// Conflict Resolution - Detect and resolve conflicts between events

import {
  EventType,
  FocusEvent,
  SessionState,
} from '../types';
import {
  CONFLICT_GROUPS,
  COMMUTATIVE_EVENTS,
  LWW_EVENTS,
  TERMINAL_EVENTS,
  EVENT_PRIORITY,
} from '../types/eventTypes';

/**
 * Check if two event types belong to the same conflict group
 */
function inSameConflictGroup(type1: EventType, type2: EventType): boolean {
  for (const group of CONFLICT_GROUPS) {
    if (group.includes(type1) && group.includes(type2)) {
      return true;
    }
  }
  return false;
}

/**
 * Detect if a local pending event conflicts with a server event
 */
export function hasConflict(
  localEvent: FocusEvent,
  serverEvent: FocusEvent
): boolean {
  // Same event (by ID) is not a conflict
  if (localEvent.id === serverEvent.id) {
    return false;
  }

  // Commutative events don't conflict with each other
  if (
    COMMUTATIVE_EVENTS.has(localEvent.type) &&
    COMMUTATIVE_EVENTS.has(serverEvent.type)
  ) {
    return false;
  }

  // Terminal events always conflict with non-terminal events
  if (TERMINAL_EVENTS.has(serverEvent.type)) {
    return true;
  }

  // LWW events conflict if they're the same type
  if (
    LWW_EVENTS.has(localEvent.type) &&
    localEvent.type === serverEvent.type
  ) {
    // For LWW, we use timestamps - later wins
    // If server event is later, local event is invalidated
    return serverEvent.timestamp >= localEvent.timestamp;
  }

  // Check if events are in the same conflict group
  if (inSameConflictGroup(localEvent.type, serverEvent.type)) {
    return true;
  }

  // If local event was based on a version before the server event
  // and they modify the same aspect of state, they conflict
  if (localEvent.baseVersion < serverEvent.baseVersion) {
    return inSameConflictGroup(localEvent.type, serverEvent.type);
  }

  return false;
}

/**
 * Check if a pending event is still valid after server state update
 */
export function isEventStillValid(
  event: FocusEvent,
  serverState: SessionState
): boolean {
  // Session ended - no more events valid
  if (serverState.status === 'ended') {
    return false;
  }

  // Check timer state validity for timer events
  switch (event.type) {
    case EventType.TIMER_STARTED:
      // Can only start from idle or paused
      return serverState.timer.status === 'idle';

    case EventType.TIMER_PAUSED:
      // Can only pause from active
      return serverState.timer.status === 'active';

    case EventType.TIMER_RESUMED:
      // Can only resume from paused
      return serverState.timer.status === 'paused';

    case EventType.TIMER_RESET:
      // Can reset from any non-ended state
      return serverState.timer.status !== 'ended';

    case EventType.CONFIG_UPDATED:
      // Config updates are always valid (LWW)
      return true;

    case EventType.PARTICIPANT_JOINED:
      // Always valid - idempotent
      return true;

    case EventType.PARTICIPANT_LEFT:
      // Valid if participant exists
      return !!serverState.participants[event.actorId];

    case EventType.SESSION_ENDED:
      // Can only end if not already ended
      return serverState.status === 'active';

    default:
      return true;
  }
}

/**
 * Update the baseVersion of an event to match current server state
 */
function updateEventBaseVersion(
  event: FocusEvent,
  newBaseVersion: number
): FocusEvent {
  return {
    ...event,
    baseVersion: newBaseVersion,
  };
}

/**
 * Rebase local pending events against server state
 * Returns only the events that are still valid and should be resent
 */
export function rebaseEvents(
  pendingEvents: FocusEvent[],
  serverVersion: number,
  serverState: SessionState
): FocusEvent[] {
  const validEvents: FocusEvent[] = [];

  for (const event of pendingEvents) {
    // Check if event is still valid given the new server state
    if (isEventStillValid(event, serverState)) {
      // Update baseVersion to current server version
      const rebasedEvent = updateEventBaseVersion(event, serverVersion);
      validEvents.push(rebasedEvent);
    }
  }

  return validEvents;
}

/**
 * Filter out pending events that have been confirmed or conflicted
 */
export function filterPendingEvents(
  pendingEvents: FocusEvent[],
  confirmedEventIds: Set<string>,
  serverEvent: FocusEvent
): FocusEvent[] {
  return pendingEvents.filter((event) => {
    // Remove confirmed events
    if (confirmedEventIds.has(event.id)) {
      return false;
    }

    // Remove events that conflict with the server event
    if (hasConflict(event, serverEvent)) {
      return false;
    }

    return true;
  });
}

/**
 * Sort events by priority for deterministic application order
 */
export function sortEventsByPriority(events: FocusEvent[]): FocusEvent[] {
  return [...events].sort((a, b) => {
    // Higher priority first
    const priorityDiff = EVENT_PRIORITY[b.type] - EVENT_PRIORITY[a.type];
    if (priorityDiff !== 0) {
      return priorityDiff;
    }

    // Same priority - sort by timestamp
    return a.timestamp - b.timestamp;
  });
}

/**
 * Merge two sets of events, resolving conflicts
 * Server events take precedence
 */
export function mergeEvents(
  localEvents: FocusEvent[],
  serverEvents: FocusEvent[]
): FocusEvent[] {
  const serverEventIds = new Set(serverEvents.map((e) => e.id));

  // Filter out local events that were accepted by server (same ID)
  const uniqueLocalEvents = localEvents.filter(
    (e) => !serverEventIds.has(e.id)
  );

  // Filter out local events that conflict with server events
  const validLocalEvents = uniqueLocalEvents.filter((localEvent) => {
    for (const serverEvent of serverEvents) {
      if (hasConflict(localEvent, serverEvent)) {
        return false;
      }
    }
    return true;
  });

  // Combine and sort
  return sortEventsByPriority([...serverEvents, ...validLocalEvents]);
}
