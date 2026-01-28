// Validator Tests

import { validateEvent } from '../src/engine/validator';
import { createEvent } from '../src/engine/eventEngine';
import { EventType, SessionState } from '../src/types';

describe('validator', () => {
  const createTestSession = (overrides: Partial<SessionState> = {}): SessionState => ({
    id: 'session-123',
    name: 'Test Session',
    code: 'ABC123',
    version: 1,
    timer: {
      totalDuration: 25 * 60 * 1000,
      elapsed: 0,
      startedAt: null,
      status: 'idle',
    },
    config: {
      focusDuration: 25,
      breakDuration: 5,
      focusMode: 'pomodoro',
      soundEnabled: true,
    },
    participants: {
      'host-123': {
        id: 'host-123',
        name: 'Test Host',
        role: 'host',
        joinedAt: Date.now(),
        isActive: true,
      },
    },
    hostId: 'host-123',
    createdAt: Date.now(),
    status: 'active',
    ...overrides,
  });

  describe('validatePermissions', () => {
    it('should allow host to perform host-only actions', () => {
      const session = createTestSession();
      const event = createEvent(
        EventType.TIMER_STARTED,
        { startedAt: Date.now() },
        session.id,
        'host-123', // Host is actor
        session.version
      );

      const result = validateEvent(event, session);
      expect(result.valid).toBe(true);
    });

    it('should reject non-host attempting host-only actions', () => {
      const session = createTestSession();
      const event = createEvent(
        EventType.TIMER_STARTED,
        { startedAt: Date.now() },
        session.id,
        'participant-456', // Not the host
        session.version
      );

      const result = validateEvent(event, session);
      expect(result.valid).toBe(false);
      expect(result.reason).toContain('Only the host');
    });

    it('should allow participants to join', () => {
      const session = createTestSession();
      const event = createEvent(
        EventType.PARTICIPANT_JOINED,
        {
          participantId: 'new-user',
          participantName: 'New User',
          joinedAt: Date.now(),
        },
        session.id,
        'new-user',
        session.version
      );

      const result = validateEvent(event, session);
      expect(result.valid).toBe(true);
    });
  });

  describe('validateTimerTransition', () => {
    it('should allow TIMER_STARTED from idle state', () => {
      const session = createTestSession({
        timer: {
          totalDuration: 25 * 60 * 1000,
          elapsed: 0,
          startedAt: null,
          status: 'idle',
        },
      });

      const event = createEvent(
        EventType.TIMER_STARTED,
        { startedAt: Date.now() },
        session.id,
        'host-123',
        session.version
      );

      const result = validateEvent(event, session);
      expect(result.valid).toBe(true);
    });

    it('should reject TIMER_STARTED from active state', () => {
      const session = createTestSession({
        timer: {
          totalDuration: 25 * 60 * 1000,
          elapsed: 0,
          startedAt: Date.now(),
          status: 'active',
        },
      });

      const event = createEvent(
        EventType.TIMER_STARTED,
        { startedAt: Date.now() },
        session.id,
        'host-123',
        session.version
      );

      const result = validateEvent(event, session);
      expect(result.valid).toBe(false);
      expect(result.reason).toContain('Cannot');
    });

    it('should allow TIMER_PAUSED from active state', () => {
      const session = createTestSession({
        timer: {
          totalDuration: 25 * 60 * 1000,
          elapsed: 0,
          startedAt: Date.now(),
          status: 'active',
        },
      });

      const event = createEvent(
        EventType.TIMER_PAUSED,
        { elapsed: 5000 },
        session.id,
        'host-123',
        session.version
      );

      const result = validateEvent(event, session);
      expect(result.valid).toBe(true);
    });

    it('should allow TIMER_RESUMED from paused state', () => {
      const session = createTestSession({
        timer: {
          totalDuration: 25 * 60 * 1000,
          elapsed: 5000,
          startedAt: null,
          status: 'paused',
        },
      });

      const event = createEvent(
        EventType.TIMER_RESUMED,
        { startedAt: Date.now() },
        session.id,
        'host-123',
        session.version
      );

      const result = validateEvent(event, session);
      expect(result.valid).toBe(true);
    });
  });

  describe('validateSessionActive', () => {
    it('should reject events for ended sessions', () => {
      const session = createTestSession({
        status: 'ended',
      });

      const event = createEvent(
        EventType.TIMER_STARTED,
        { startedAt: Date.now() },
        session.id,
        'host-123',
        session.version
      );

      const result = validateEvent(event, session);
      expect(result.valid).toBe(false);
      expect(result.reason).toContain('ended');
    });
  });

  describe('validateConfigUpdate', () => {
    it('should validate focus duration bounds', () => {
      const session = createTestSession();

      // Invalid focus duration (too short)
      const event = createEvent(
        EventType.CONFIG_UPDATED,
        { focusDuration: 1 }, // Minimum is 5
        session.id,
        'host-123',
        session.version
      );

      const result = validateEvent(event, session);
      expect(result.valid).toBe(false);
      expect(result.reason).toContain('duration');
    });

    it('should allow valid config updates', () => {
      const session = createTestSession();

      const event = createEvent(
        EventType.CONFIG_UPDATED,
        { focusDuration: 30, breakDuration: 10 },
        session.id,
        'host-123',
        session.version
      );

      const result = validateEvent(event, session);
      expect(result.valid).toBe(true);
    });
  });
});
