// Event Engine - Core functions for creating and applying events

import { v4 as uuidv4 } from 'uuid';
import {
  EventType,
  FocusEvent,
  SessionState,
  EventPayloadMap,
  SessionCreatedEvent,
  TimerStartedEvent,
  TimerPausedEvent,
  TimerResumedEvent,
  TimerResetEvent,
  ConfigUpdatedEvent,
  ParticipantJoinedEvent,
  ParticipantLeftEvent,
  SessionEndedEvent,
  TimerState,
  Participant,
} from '../types';
import { TIMER_CONFIG } from '../types/config';

/**
 * Create a typed event with baseVersion and timestamps
 */
export function createEvent<T extends EventType>(
  type: T,
  payload: EventPayloadMap[T],
  sessionId: string,
  actorId: string,
  baseVersion: number
): FocusEvent {
  const baseEvent = {
    id: uuidv4(),
    type,
    sessionId,
    actorId,
    timestamp: Date.now(),
    baseVersion,
  };

  return { ...baseEvent, payload } as FocusEvent;
}

/**
 * Create initial session state from SESSION_CREATED event
 */
function createInitialState(event: SessionCreatedEvent): SessionState {
  const { sessionName, hostId, hostName, config, code } = event.payload;

  return {
    id: event.sessionId,
    name: sessionName,
    code,
    version: 1,
    timer: {
      totalDuration: config.focusDuration * TIMER_CONFIG.MINUTES_TO_MS,
      elapsed: 0,
      startedAt: null,
      status: 'idle',
    },
    config,
    participants: {
      [hostId]: {
        id: hostId,
        name: hostName,
        role: 'host',
        joinedAt: event.timestamp,
        isActive: true,
      },
    },
    hostId,
    createdAt: event.timestamp,
    status: 'active',
  };
}

/**
 * Apply TIMER_STARTED event
 */
function applyTimerStarted(
  state: SessionState,
  event: TimerStartedEvent
): SessionState {
  const timer: TimerState = {
    ...state.timer,
    status: 'active',
    startedAt: event.payload.startedAt,
  };

  return { ...state, timer };
}

/**
 * Apply TIMER_PAUSED event
 */
function applyTimerPaused(
  state: SessionState,
  event: TimerPausedEvent
): SessionState {
  const timer: TimerState = {
    ...state.timer,
    status: 'paused',
    elapsed: event.payload.elapsed,
    startedAt: null,
  };

  return { ...state, timer };
}

/**
 * Apply TIMER_RESUMED event
 */
function applyTimerResumed(
  state: SessionState,
  event: TimerResumedEvent
): SessionState {
  const timer: TimerState = {
    ...state.timer,
    status: 'active',
    startedAt: event.payload.startedAt,
  };

  return { ...state, timer };
}

/**
 * Apply TIMER_RESET event
 */
function applyTimerReset(
  state: SessionState,
  _event: TimerResetEvent
): SessionState {
  const timer: TimerState = {
    ...state.timer,
    status: 'idle',
    elapsed: 0,
    startedAt: null,
  };

  return { ...state, timer };
}

/**
 * Apply CONFIG_UPDATED event (LWW per field)
 */
function applyConfigUpdated(
  state: SessionState,
  event: ConfigUpdatedEvent
): SessionState {
  const { focusDuration, breakDuration, focusMode, soundEnabled } = event.payload;

  const config = { ...state.config };

  if (focusDuration !== undefined) {
    config.focusDuration = focusDuration;
  }
  if (breakDuration !== undefined) {
    config.breakDuration = breakDuration;
  }
  if (focusMode !== undefined) {
    config.focusMode = focusMode;
  }
  if (soundEnabled !== undefined) {
    config.soundEnabled = soundEnabled;
  }

  // Also update timer total duration if focus duration changed
  const timer: TimerState =
    focusDuration !== undefined
      ? {
          ...state.timer,
          totalDuration: focusDuration * TIMER_CONFIG.MINUTES_TO_MS,
        }
      : state.timer;

  return { ...state, config, timer };
}

/**
 * Apply PARTICIPANT_JOINED event (idempotent)
 */
function applyParticipantJoined(
  state: SessionState,
  event: ParticipantJoinedEvent
): SessionState {
  const { participantId, participantName, joinedAt } = event.payload;

  // If participant already exists, just mark them active (rejoin)
  if (state.participants[participantId]) {
    const participants = {
      ...state.participants,
      [participantId]: {
        ...state.participants[participantId],
        isActive: true,
      },
    };
    return { ...state, participants };
  }

  // New participant
  const participant: Participant = {
    id: participantId,
    name: participantName,
    role: 'participant',
    joinedAt,
    isActive: true,
  };

  const participants = {
    ...state.participants,
    [participantId]: participant,
  };

  return { ...state, participants };
}

/**
 * Apply PARTICIPANT_LEFT event
 */
function applyParticipantLeft(
  state: SessionState,
  event: ParticipantLeftEvent
): SessionState {
  const { participantId } = event.payload;

  // Mark participant as inactive rather than removing
  if (!state.participants[participantId]) {
    return state; // Already not in session
  }

  const participants = {
    ...state.participants,
    [participantId]: {
      ...state.participants[participantId],
      isActive: false,
    },
  };

  return { ...state, participants };
}

/**
 * Apply SESSION_ENDED event (terminal)
 */
function applySessionEnded(
  state: SessionState,
  _event: SessionEndedEvent
): SessionState {
  return {
    ...state,
    status: 'ended',
    timer: {
      ...state.timer,
      status: 'ended',
      startedAt: null,
    },
  };
}

/**
 * Idempotent event application with Set-based deduplication
 * Returns the new state after applying the event
 */
export function applyEvent(
  state: SessionState | null,
  event: FocusEvent,
  appliedEventIds: Set<string>
): { state: SessionState | null; applied: boolean } {
  // Idempotency check - skip if already applied
  if (appliedEventIds.has(event.id)) {
    return { state, applied: false };
  }

  // Handle SESSION_CREATED specially - it creates initial state
  if (event.type === EventType.SESSION_CREATED) {
    const newState = createInitialState(event as SessionCreatedEvent);
    return { state: newState, applied: true };
  }

  // For all other events, we need existing state
  if (!state) {
    console.warn('Cannot apply event without existing state:', event.type);
    return { state: null, applied: false };
  }

  // Don't apply events to ended sessions (except for reads)
  if (state.status === 'ended') {
    return { state, applied: false };
  }

  let newState: SessionState;

  switch (event.type) {
    case EventType.TIMER_STARTED:
      newState = applyTimerStarted(state, event);
      break;

    case EventType.TIMER_PAUSED:
      newState = applyTimerPaused(state, event);
      break;

    case EventType.TIMER_RESUMED:
      newState = applyTimerResumed(state, event);
      break;

    case EventType.TIMER_RESET:
      newState = applyTimerReset(state, event);
      break;

    case EventType.CONFIG_UPDATED:
      newState = applyConfigUpdated(state, event);
      break;

    case EventType.PARTICIPANT_JOINED:
      newState = applyParticipantJoined(state, event);
      break;

    case EventType.PARTICIPANT_LEFT:
      newState = applyParticipantLeft(state, event);
      break;

    case EventType.SESSION_ENDED:
      newState = applySessionEnded(state, event);
      break;

    default:
      console.warn('Unknown event type:', (event as FocusEvent).type);
      return { state, applied: false };
  }

  return { state: newState, applied: true };
}

/**
 * Apply multiple events in sequence
 */
export function applyEvents(
  initialState: SessionState | null,
  events: FocusEvent[],
  appliedEventIds: Set<string>
): { state: SessionState | null; newlyAppliedIds: string[] } {
  let currentState = initialState;
  const newlyAppliedIds: string[] = [];

  for (const event of events) {
    const result = applyEvent(currentState, event, appliedEventIds);
    if (result.applied) {
      currentState = result.state;
      appliedEventIds.add(event.id);
      newlyAppliedIds.push(event.id);
    }
  }

  return { state: currentState, newlyAppliedIds };
}

/**
 * Calculate current elapsed time from timer state
 */
export function calculateElapsed(timer: TimerState): number {
  if (timer.status === 'active' && timer.startedAt !== null) {
    return timer.elapsed + (Date.now() - timer.startedAt);
  }
  return timer.elapsed;
}

/**
 * Calculate remaining time from timer state
 */
export function calculateRemaining(timer: TimerState): number {
  const elapsed = calculateElapsed(timer);
  return Math.max(0, timer.totalDuration - elapsed);
}
