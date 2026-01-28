// Event Validator - Validate events against state and permissions

import {
  EventType,
  FocusEvent,
  SessionState,
} from '../types';
import {
  HOST_ONLY_EVENTS,
  VALID_TIMER_TRANSITIONS,
} from '../types/eventTypes';
import { SESSION_CONSTRAINTS } from '../types/config';

export interface ValidationResult {
  valid: boolean;
  reason?: string;
}

/**
 * Check if actor has permission to perform this event
 */
function validatePermissions(
  event: FocusEvent,
  state: SessionState | null
): ValidationResult {
  // SESSION_CREATED doesn't require existing state
  if (event.type === EventType.SESSION_CREATED) {
    return { valid: true };
  }

  // Need state for all other events
  if (!state) {
    return { valid: false, reason: 'Session does not exist' };
  }

  // Check host-only events
  if (HOST_ONLY_EVENTS.has(event.type)) {
    if (event.actorId !== state.hostId) {
      return {
        valid: false,
        reason: `Only the host can perform ${event.type}`,
      };
    }
  }

  return { valid: true };
}

/**
 * Check if timer state transition is valid
 */
function validateTimerTransition(
  event: FocusEvent,
  state: SessionState
): ValidationResult {
  const timerEvents = [
    EventType.TIMER_STARTED,
    EventType.TIMER_PAUSED,
    EventType.TIMER_RESUMED,
    EventType.TIMER_RESET,
  ];

  if (!timerEvents.includes(event.type)) {
    return { valid: true };
  }

  const currentStatus = state.timer.status;
  const validTransitions = VALID_TIMER_TRANSITIONS[currentStatus] || [];

  if (!validTransitions.includes(event.type)) {
    return {
      valid: false,
      reason: `Cannot ${event.type} when timer is ${currentStatus}`,
    };
  }

  return { valid: true };
}

/**
 * Validate session is not ended
 */
function validateSessionActive(
  event: FocusEvent,
  state: SessionState | null
): ValidationResult {
  if (!state) {
    // SESSION_CREATED is allowed without state
    if (event.type === EventType.SESSION_CREATED) {
      return { valid: true };
    }
    return { valid: false, reason: 'Session does not exist' };
  }

  if (state.status === 'ended') {
    return { valid: false, reason: 'Session has ended' };
  }

  return { valid: true };
}

/**
 * Validate CONFIG_UPDATED payload
 */
function validateConfigUpdate(event: FocusEvent): ValidationResult {
  if (event.type !== EventType.CONFIG_UPDATED) {
    return { valid: true };
  }

  const { focusDuration, breakDuration } = event.payload;

  if (focusDuration !== undefined) {
    if (
      focusDuration < SESSION_CONSTRAINTS.MIN_FOCUS_DURATION ||
      focusDuration > SESSION_CONSTRAINTS.MAX_FOCUS_DURATION
    ) {
      return {
        valid: false,
        reason: `Focus duration must be between ${SESSION_CONSTRAINTS.MIN_FOCUS_DURATION} and ${SESSION_CONSTRAINTS.MAX_FOCUS_DURATION} minutes`,
      };
    }
  }

  if (breakDuration !== undefined) {
    if (
      breakDuration < SESSION_CONSTRAINTS.MIN_BREAK_DURATION ||
      breakDuration > SESSION_CONSTRAINTS.MAX_BREAK_DURATION
    ) {
      return {
        valid: false,
        reason: `Break duration must be between ${SESSION_CONSTRAINTS.MIN_BREAK_DURATION} and ${SESSION_CONSTRAINTS.MAX_BREAK_DURATION} minutes`,
      };
    }
  }

  return { valid: true };
}

/**
 * Validate PARTICIPANT_JOINED payload
 */
function validateParticipantJoined(
  event: FocusEvent,
  state: SessionState | null
): ValidationResult {
  if (event.type !== EventType.PARTICIPANT_JOINED) {
    return { valid: true };
  }

  if (!state) {
    return { valid: false, reason: 'Session does not exist' };
  }

  const participantCount = Object.keys(state.participants).length;
  if (participantCount >= SESSION_CONSTRAINTS.MAX_PARTICIPANTS) {
    return {
      valid: false,
      reason: `Session has reached maximum participants (${SESSION_CONSTRAINTS.MAX_PARTICIPANTS})`,
    };
  }

  const { participantName } = event.payload;
  if (
    participantName.length > SESSION_CONSTRAINTS.PARTICIPANT_NAME_MAX_LENGTH
  ) {
    return {
      valid: false,
      reason: `Participant name too long (max ${SESSION_CONSTRAINTS.PARTICIPANT_NAME_MAX_LENGTH} characters)`,
    };
  }

  return { valid: true };
}

/**
 * Validate SESSION_CREATED payload
 */
function validateSessionCreated(event: FocusEvent): ValidationResult {
  if (event.type !== EventType.SESSION_CREATED) {
    return { valid: true };
  }

  const { sessionName, hostName, config, code } = event.payload;

  if (sessionName.length > SESSION_CONSTRAINTS.SESSION_NAME_MAX_LENGTH) {
    return {
      valid: false,
      reason: `Session name too long (max ${SESSION_CONSTRAINTS.SESSION_NAME_MAX_LENGTH} characters)`,
    };
  }

  if (hostName.length > SESSION_CONSTRAINTS.PARTICIPANT_NAME_MAX_LENGTH) {
    return {
      valid: false,
      reason: `Host name too long (max ${SESSION_CONSTRAINTS.PARTICIPANT_NAME_MAX_LENGTH} characters)`,
    };
  }

  if (code.length !== SESSION_CONSTRAINTS.SESSION_CODE_LENGTH) {
    return {
      valid: false,
      reason: `Session code must be ${SESSION_CONSTRAINTS.SESSION_CODE_LENGTH} characters`,
    };
  }

  // Validate config
  if (
    config.focusDuration < SESSION_CONSTRAINTS.MIN_FOCUS_DURATION ||
    config.focusDuration > SESSION_CONSTRAINTS.MAX_FOCUS_DURATION
  ) {
    return {
      valid: false,
      reason: `Focus duration must be between ${SESSION_CONSTRAINTS.MIN_FOCUS_DURATION} and ${SESSION_CONSTRAINTS.MAX_FOCUS_DURATION} minutes`,
    };
  }

  if (
    config.breakDuration < SESSION_CONSTRAINTS.MIN_BREAK_DURATION ||
    config.breakDuration > SESSION_CONSTRAINTS.MAX_BREAK_DURATION
  ) {
    return {
      valid: false,
      reason: `Break duration must be between ${SESSION_CONSTRAINTS.MIN_BREAK_DURATION} and ${SESSION_CONSTRAINTS.MAX_BREAK_DURATION} minutes`,
    };
  }

  return { valid: true };
}

/**
 * Validate event against current state and actor permissions
 */
export function validateEvent(
  event: FocusEvent,
  state: SessionState | null
): ValidationResult {
  // Run all validators in order
  const validators = [
    () => validateSessionActive(event, state),
    () => validatePermissions(event, state),
    () => validateTimerTransition(event, state!),
    () => validateConfigUpdate(event),
    () => validateParticipantJoined(event, state),
    () => validateSessionCreated(event),
  ];

  for (const validator of validators) {
    // Skip timer transition validation if no state (SESSION_CREATED)
    if (validator.name === 'validateTimerTransition' && !state) {
      continue;
    }

    const result = validator();
    if (!result.valid) {
      return result;
    }
  }

  return { valid: true };
}

/**
 * Validate event and throw if invalid
 */
export function assertValidEvent(
  event: FocusEvent,
  state: SessionState | null
): void {
  const result = validateEvent(event, state);
  if (!result.valid) {
    throw new Error(`Invalid event: ${result.reason}`);
  }
}
