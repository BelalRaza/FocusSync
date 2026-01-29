// Event Engine Tests

import {
  createEvent,
  applyEvent,
  calculateElapsed,
  calculateRemaining,
} from '../src/engine/eventEngine';
import { EventType, SessionState } from '../src/types';

describe('eventEngine', () => {
  describe('createEvent', () => {
    it('should create an event with correct structure', () => {
      const event = createEvent(
        EventType.TIMER_STARTED,
        { startedAt: Date.now() },
        'session-123',
        'user-456',
        1,
      );

      expect(event).toHaveProperty('id');
      expect(event.type).toBe(EventType.TIMER_STARTED);
      expect(event.sessionId).toBe('session-123');
      expect(event.actorId).toBe('user-456');
      expect(event.baseVersion).toBe(1);
      expect(event).toHaveProperty('timestamp');
      expect(event).toHaveProperty('payload');
    });

    it('should generate unique event IDs', () => {
      const event1 = createEvent(
        EventType.TIMER_STARTED,
        { startedAt: Date.now() },
        'session-123',
        'user-456',
        1,
      );
      const event2 = createEvent(
        EventType.TIMER_STARTED,
        { startedAt: Date.now() },
        'session-123',
        'user-456',
        1,
      );

      expect(event1.id).not.toBe(event2.id);
    });
  });

  describe('applyEvent', () => {
    it('should create initial state from SESSION_CREATED event', () => {
      const event = createEvent(
        EventType.SESSION_CREATED,
        {
          sessionName: 'Test Session',
          hostId: 'host-123',
          hostName: 'Test Host',
          config: {
            focusDuration: 25,
            breakDuration: 5,
            focusMode: 'pomodoro',
            soundEnabled: true,
          },
          code: 'ABC123',
        },
        'session-123',
        'host-123',
        0,
      );

      const appliedEventIds = new Set<string>();
      const result = applyEvent(null, event, appliedEventIds);

      expect(result.applied).toBe(true);
      expect(result.state).not.toBeNull();
      expect(result.state?.name).toBe('Test Session');
      expect(result.state?.hostId).toBe('host-123');
      expect(result.state?.timer.status).toBe('idle');
    });

    it('should not apply the same event twice (idempotency)', () => {
      const createSessionEvent = createEvent(
        EventType.SESSION_CREATED,
        {
          sessionName: 'Test Session',
          hostId: 'host-123',
          hostName: 'Test Host',
          config: {
            focusDuration: 25,
            breakDuration: 5,
            focusMode: 'pomodoro',
            soundEnabled: true,
          },
          code: 'ABC123',
        },
        'session-123',
        'host-123',
        0,
      );

      const appliedEventIds = new Set<string>();
      const result1 = applyEvent(null, createSessionEvent, appliedEventIds);
      appliedEventIds.add(createSessionEvent.id);

      // Try to apply the same event again
      const result2 = applyEvent(
        result1.state,
        createSessionEvent,
        appliedEventIds,
      );

      expect(result2.applied).toBe(false);
      expect(result2.state).toBe(result1.state);
    });

    it('should apply TIMER_STARTED event correctly', () => {
      // Create session first
      const createSessionEvent = createEvent(
        EventType.SESSION_CREATED,
        {
          sessionName: 'Test Session',
          hostId: 'host-123',
          hostName: 'Test Host',
          config: {
            focusDuration: 25,
            breakDuration: 5,
            focusMode: 'pomodoro',
            soundEnabled: true,
          },
          code: 'ABC123',
        },
        'session-123',
        'host-123',
        0,
      );

      const appliedEventIds = new Set<string>();
      const createResult = applyEvent(
        null,
        createSessionEvent,
        appliedEventIds,
      );
      appliedEventIds.add(createSessionEvent.id);

      const now = Date.now();
      const timerStartedEvent = createEvent(
        EventType.TIMER_STARTED,
        { startedAt: now },
        'session-123',
        'host-123',
        1,
      );

      const startResult = applyEvent(
        createResult.state,
        timerStartedEvent,
        appliedEventIds,
      );

      expect(startResult.applied).toBe(true);
      expect(startResult.state?.timer.status).toBe('active');
      expect(startResult.state?.timer.startedAt).toBe(now);
    });

    it('should not apply events to ended session', () => {
      const endedSession: SessionState = {
        id: 'session-123',
        name: 'Test Session',
        code: 'ABC123',
        version: 5,
        timer: {
          totalDuration: 25 * 60 * 1000,
          elapsed: 0,
          startedAt: null,
          status: 'ended',
        },
        config: {
          focusDuration: 25,
          breakDuration: 5,
          focusMode: 'pomodoro',
          soundEnabled: true,
        },
        participants: {},
        hostId: 'host-123',
        createdAt: Date.now(),
        status: 'ended',
      };

      const timerStartedEvent = createEvent(
        EventType.TIMER_STARTED,
        { startedAt: Date.now() },
        'session-123',
        'host-123',
        5,
      );

      const appliedEventIds = new Set<string>();
      const result = applyEvent(
        endedSession,
        timerStartedEvent,
        appliedEventIds,
      );

      expect(result.applied).toBe(false);
      expect(result.state).toBe(endedSession);
    });
  });

  describe('calculateElapsed', () => {
    it('should return elapsed time for paused timer', () => {
      const timer = {
        totalDuration: 25 * 60 * 1000,
        elapsed: 5000,
        startedAt: null,
        status: 'paused' as const,
      };

      expect(calculateElapsed(timer)).toBe(5000);
    });

    it('should calculate running time for active timer', () => {
      const startTime = Date.now() - 10000; // Started 10 seconds ago
      const timer = {
        totalDuration: 25 * 60 * 1000,
        elapsed: 5000,
        startedAt: startTime,
        status: 'active' as const,
      };

      const elapsed = calculateElapsed(timer);
      // Should be approximately 15000ms (5000 previous + ~10000 running)
      expect(elapsed).toBeGreaterThanOrEqual(14900);
      expect(elapsed).toBeLessThan(16000);
    });
  });

  describe('calculateRemaining', () => {
    it('should calculate remaining time correctly', () => {
      const timer = {
        totalDuration: 25 * 60 * 1000, // 25 minutes
        elapsed: 5 * 60 * 1000, // 5 minutes elapsed
        startedAt: null,
        status: 'paused' as const,
      };

      const remaining = calculateRemaining(timer);
      expect(remaining).toBe(20 * 60 * 1000); // 20 minutes remaining
    });

    it('should not return negative remaining time', () => {
      const timer = {
        totalDuration: 25 * 60 * 1000, // 25 minutes
        elapsed: 30 * 60 * 1000, // 30 minutes elapsed (overtime)
        startedAt: null,
        status: 'paused' as const,
      };

      const remaining = calculateRemaining(timer);
      expect(remaining).toBe(0);
    });
  });
});
