// Session Manager - Handles session state on the server

const { v4: uuidv4 } = require('uuid');
const { validateEvent, EVENT_TYPES } = require('./eventValidator');

const MINUTES_TO_MS = 60 * 1000;

class SessionManager {
  constructor() {
    // sessionId -> SessionState
    this.sessions = new Map();
    // sessionCode -> sessionId (for joining by code)
    this.sessionCodes = new Map();
  }

  /**
   * Generate a random 6-character session code
   */
  generateSessionCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    // Ensure uniqueness
    if (this.sessionCodes.has(code)) {
      return this.generateSessionCode();
    }
    return code;
  }

  /**
   * Create a new session from SESSION_CREATED event
   */
  createSession(event) {
    const { sessionName, hostId, hostName, config, code } = event.payload;
    const sessionId = event.sessionId;

    const session = {
      id: sessionId,
      name: sessionName,
      code,
      version: 1,
      timer: {
        totalDuration: config.focusDuration * MINUTES_TO_MS,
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

    this.sessions.set(sessionId, session);
    this.sessionCodes.set(code, sessionId);

    return session;
  }

  /**
   * Get session by ID
   */
  getSession(sessionId) {
    return this.sessions.get(sessionId) || null;
  }

  /**
   * Get session by code
   */
  getSessionByCode(code) {
    const sessionId = this.sessionCodes.get(code.toUpperCase());
    return sessionId ? this.getSession(sessionId) : null;
  }

  /**
   * Apply an event to a session
   * Returns { success, session?, newVersion?, error? }
   */
  applyEvent(sessionId, event) {
    const session = this.sessions.get(sessionId);

    // Validate the event
    const validation = validateEvent(event, session);
    if (!validation.valid) {
      return { success: false, error: validation.reason };
    }

    // Handle SESSION_CREATED specially
    if (event.type === EVENT_TYPES.SESSION_CREATED) {
      const newSession = this.createSession(event);
      return { success: true, session: newSession, newVersion: 1 };
    }

    if (!session) {
      return { success: false, error: 'Session not found' };
    }

    // Apply the event based on type
    const updatedSession = this.applyEventToSession(session, event);
    
    // Increment version
    updatedSession.version = session.version + 1;
    
    // Store updated session
    this.sessions.set(sessionId, updatedSession);

    return {
      success: true,
      session: updatedSession,
      newVersion: updatedSession.version,
    };
  }

  /**
   * Apply event to session and return new session state
   */
  applyEventToSession(session, event) {
    const newSession = { ...session };

    switch (event.type) {
      case EVENT_TYPES.TIMER_STARTED:
        newSession.timer = {
          ...session.timer,
          status: 'active',
          startedAt: event.payload.startedAt,
        };
        break;

      case EVENT_TYPES.TIMER_PAUSED:
        newSession.timer = {
          ...session.timer,
          status: 'paused',
          elapsed: event.payload.elapsed,
          startedAt: null,
        };
        break;

      case EVENT_TYPES.TIMER_RESUMED:
        newSession.timer = {
          ...session.timer,
          status: 'active',
          startedAt: event.payload.startedAt,
        };
        break;

      case EVENT_TYPES.TIMER_RESET:
        newSession.timer = {
          ...session.timer,
          status: 'idle',
          elapsed: 0,
          startedAt: null,
        };
        break;

      case EVENT_TYPES.CONFIG_UPDATED: {
        const { focusDuration, breakDuration, focusMode, soundEnabled } = event.payload;
        newSession.config = { ...session.config };
        
        if (focusDuration !== undefined) {
          newSession.config.focusDuration = focusDuration;
          newSession.timer = {
            ...newSession.timer,
            totalDuration: focusDuration * MINUTES_TO_MS,
          };
        }
        if (breakDuration !== undefined) {
          newSession.config.breakDuration = breakDuration;
        }
        if (focusMode !== undefined) {
          newSession.config.focusMode = focusMode;
        }
        if (soundEnabled !== undefined) {
          newSession.config.soundEnabled = soundEnabled;
        }
        break;
      }

      case EVENT_TYPES.PARTICIPANT_JOINED: {
        const { participantId, participantName, joinedAt } = event.payload;
        newSession.participants = {
          ...session.participants,
          [participantId]: {
            id: participantId,
            name: participantName,
            role: 'participant',
            joinedAt,
            isActive: true,
          },
        };
        break;
      }

      case EVENT_TYPES.PARTICIPANT_LEFT: {
        const { participantId } = event.payload;
        if (session.participants[participantId]) {
          newSession.participants = {
            ...session.participants,
            [participantId]: {
              ...session.participants[participantId],
              isActive: false,
            },
          };
        }
        break;
      }

      case EVENT_TYPES.SESSION_ENDED:
        newSession.status = 'ended';
        newSession.timer = {
          ...session.timer,
          status: 'ended',
          startedAt: null,
        };
        break;
    }

    return newSession;
  }

  /**
   * Remove a session (cleanup)
   */
  removeSession(sessionId) {
    const session = this.sessions.get(sessionId);
    if (session) {
      this.sessionCodes.delete(session.code);
      this.sessions.delete(sessionId);
    }
  }

  /**
   * Get active session count
   */
  getActiveSessionCount() {
    return this.sessions.size;
  }
}

module.exports = SessionManager;
