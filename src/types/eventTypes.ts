// Event type constants and conflict rule mappings

import { EventType } from './types';

// Events that only the host can perform
export const HOST_ONLY_EVENTS: Set<EventType> = new Set([
  EventType.TIMER_STARTED,
  EventType.TIMER_PAUSED,
  EventType.TIMER_RESUMED,
  EventType.TIMER_RESET,
  EventType.CONFIG_UPDATED,
  EventType.SESSION_ENDED,
]);

// Events that any participant can perform
export const PARTICIPANT_EVENTS: Set<EventType> = new Set([
  EventType.PARTICIPANT_JOINED,
  EventType.PARTICIPANT_LEFT,
]);

// Timer state transitions - valid (from -> to) pairs
export const VALID_TIMER_TRANSITIONS: Record<string, EventType[]> = {
  idle: [EventType.TIMER_STARTED],
  active: [EventType.TIMER_PAUSED, EventType.TIMER_RESET],
  paused: [EventType.TIMER_RESUMED, EventType.TIMER_RESET],
  ended: [], // No transitions from ended
};

// Events that conflict with each other
// If two events are in the same conflict group, they conflict
export const CONFLICT_GROUPS: EventType[][] = [
  // Timer control events conflict with each other
  [
    EventType.TIMER_STARTED,
    EventType.TIMER_PAUSED,
    EventType.TIMER_RESUMED,
    EventType.TIMER_RESET,
  ],
  // Session end conflicts with everything
  [EventType.SESSION_ENDED],
];

// Events that can be safely applied in any order (commutative)
export const COMMUTATIVE_EVENTS: Set<EventType> = new Set([
  EventType.PARTICIPANT_JOINED,
  EventType.PARTICIPANT_LEFT,
]);

// Last-Write-Wins events - these use timestamp comparison
export const LWW_EVENTS: Set<EventType> = new Set([EventType.CONFIG_UPDATED]);

// Events that are idempotent by nature
export const IDEMPOTENT_EVENTS: Set<EventType> = new Set([
  EventType.PARTICIPANT_JOINED, // Same participant joining twice is a no-op
  EventType.PARTICIPANT_LEFT, // Same participant leaving twice is a no-op
  EventType.SESSION_ENDED, // Ending twice is a no-op
]);

// Terminal events - no events can be applied after these
export const TERMINAL_EVENTS: Set<EventType> = new Set([EventType.SESSION_ENDED]);

// Event priority for conflict resolution (higher = wins)
export const EVENT_PRIORITY: Record<EventType, number> = {
  [EventType.SESSION_CREATED]: 10,
  [EventType.SESSION_ENDED]: 9,
  [EventType.TIMER_STARTED]: 5,
  [EventType.TIMER_PAUSED]: 5,
  [EventType.TIMER_RESUMED]: 5,
  [EventType.TIMER_RESET]: 5,
  [EventType.CONFIG_UPDATED]: 3,
  [EventType.PARTICIPANT_JOINED]: 1,
  [EventType.PARTICIPANT_LEFT]: 1,
};
