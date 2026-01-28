// Event Validator - Server-side validation (authoritative)

const EVENT_TYPES = {
  SESSION_CREATED: 'SESSION_CREATED',
  TIMER_STARTED: 'TIMER_STARTED',
  TIMER_PAUSED: 'TIMER_PAUSED',
  TIMER_RESUMED: 'TIMER_RESUMED',
  TIMER_RESET: 'TIMER_RESET',
  CONFIG_UPDATED: 'CONFIG_UPDATED',
  PARTICIPANT_JOINED: 'PARTICIPANT_JOINED',
  PARTICIPANT_LEFT: 'PARTICIPANT_LEFT',
  SESSION_ENDED: 'SESSION_ENDED',
};

// Events that only the host can perform
const HOST_ONLY_EVENTS = new Set([
  EVENT_TYPES.TIMER_STARTED,
  EVENT_TYPES.TIMER_PAUSED,
  EVENT_TYPES.TIMER_RESUMED,
  EVENT_TYPES.TIMER_RESET,
  EVENT_TYPES.CONFIG_UPDATED,
  EVENT_TYPES.SESSION_ENDED,
]);

// Valid timer state transitions
const VALID_TIMER_TRANSITIONS = {
  idle: [EVENT_TYPES.TIMER_STARTED],
  active: [EVENT_TYPES.TIMER_PAUSED, EVENT_TYPES.TIMER_RESET],
  paused: [EVENT_TYPES.TIMER_RESUMED, EVENT_TYPES.TIMER_RESET],
  ended: [],
};

// Session constraints
const SESSION_CONSTRAINTS = {
  MIN_FOCUS_DURATION: 5,
  MAX_FOCUS_DURATION: 120,
  MIN_BREAK_DURATION: 1,
  MAX_BREAK_DURATION: 30,
  SESSION_CODE_LENGTH: 6,
  MAX_PARTICIPANTS: 50,
  SESSION_NAME_MAX_LENGTH: 50,
  PARTICIPANT_NAME_MAX_LENGTH: 30,
};

/**
 * Validate event against current state and actor permissions
 * @param {Object} event - The event to validate
 * @param {Object|null} session - Current session state
 * @returns {{ valid: boolean, reason?: string }}
 */
function validateEvent(event, session) {
  // SESSION_CREATED doesn't require existing state
  if (event.type === EVENT_TYPES.SESSION_CREATED) {
    return validateSessionCreated(event);
  }

  // All other events need existing session
  if (!session) {
    return { valid: false, reason: 'Session does not exist' };
  }

  // Check if session has ended
  if (session.status === 'ended') {
    return { valid: false, reason: 'Session has ended' };
  }

  // Check host-only permissions
  if (HOST_ONLY_EVENTS.has(event.type)) {
    if (event.actorId !== session.hostId) {
      return { valid: false, reason: `Only the host can perform ${event.type}` };
    }
  }

  // Validate specific event types
  switch (event.type) {
    case EVENT_TYPES.TIMER_STARTED:
    case EVENT_TYPES.TIMER_PAUSED:
    case EVENT_TYPES.TIMER_RESUMED:
    case EVENT_TYPES.TIMER_RESET:
      return validateTimerTransition(event, session);

    case EVENT_TYPES.CONFIG_UPDATED:
      return validateConfigUpdate(event);

    case EVENT_TYPES.PARTICIPANT_JOINED:
      return validateParticipantJoined(event, session);

    case EVENT_TYPES.PARTICIPANT_LEFT:
      return { valid: true };

    case EVENT_TYPES.SESSION_ENDED:
      return { valid: true };

    default:
      return { valid: false, reason: `Unknown event type: ${event.type}` };
  }
}

function validateSessionCreated(event) {
  const { sessionName, hostName, config, code } = event.payload;

  if (!sessionName || sessionName.length > SESSION_CONSTRAINTS.SESSION_NAME_MAX_LENGTH) {
    return { valid: false, reason: 'Invalid session name' };
  }

  if (!hostName || hostName.length > SESSION_CONSTRAINTS.PARTICIPANT_NAME_MAX_LENGTH) {
    return { valid: false, reason: 'Invalid host name' };
  }

  if (!code || code.length !== SESSION_CONSTRAINTS.SESSION_CODE_LENGTH) {
    return { valid: false, reason: 'Invalid session code' };
  }

  if (!config) {
    return { valid: false, reason: 'Missing config' };
  }

  if (config.focusDuration < SESSION_CONSTRAINTS.MIN_FOCUS_DURATION ||
      config.focusDuration > SESSION_CONSTRAINTS.MAX_FOCUS_DURATION) {
    return { valid: false, reason: 'Invalid focus duration' };
  }

  if (config.breakDuration < SESSION_CONSTRAINTS.MIN_BREAK_DURATION ||
      config.breakDuration > SESSION_CONSTRAINTS.MAX_BREAK_DURATION) {
    return { valid: false, reason: 'Invalid break duration' };
  }

  return { valid: true };
}

function validateTimerTransition(event, session) {
  const currentStatus = session.timer.status;
  const validTransitions = VALID_TIMER_TRANSITIONS[currentStatus] || [];

  if (!validTransitions.includes(event.type)) {
    return {
      valid: false,
      reason: `Cannot ${event.type} when timer is ${currentStatus}`,
    };
  }

  return { valid: true };
}

function validateConfigUpdate(event) {
  const { focusDuration, breakDuration } = event.payload;

  if (focusDuration !== undefined) {
    if (focusDuration < SESSION_CONSTRAINTS.MIN_FOCUS_DURATION ||
        focusDuration > SESSION_CONSTRAINTS.MAX_FOCUS_DURATION) {
      return { valid: false, reason: 'Invalid focus duration' };
    }
  }

  if (breakDuration !== undefined) {
    if (breakDuration < SESSION_CONSTRAINTS.MIN_BREAK_DURATION ||
        breakDuration > SESSION_CONSTRAINTS.MAX_BREAK_DURATION) {
      return { valid: false, reason: 'Invalid break duration' };
    }
  }

  return { valid: true };
}

function validateParticipantJoined(event, session) {
  const participantCount = Object.keys(session.participants).length;

  if (participantCount >= SESSION_CONSTRAINTS.MAX_PARTICIPANTS) {
    return { valid: false, reason: 'Session is full' };
  }

  const { participantName } = event.payload;
  if (!participantName || participantName.length > SESSION_CONSTRAINTS.PARTICIPANT_NAME_MAX_LENGTH) {
    return { valid: false, reason: 'Invalid participant name' };
  }

  return { valid: true };
}

module.exports = {
  validateEvent,
  EVENT_TYPES,
};
