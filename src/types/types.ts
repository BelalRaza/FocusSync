// FocusSync Core Types

// Timer status states
export type TimerStatus = 'idle' | 'active' | 'paused' | 'ended';

// Focus modes
export type FocusMode = 'pomodoro' | 'custom' | 'infinite';

// Participant roles
export type ParticipantRole = 'host' | 'participant';

// Timer state
export interface TimerState {
  totalDuration: number; // in milliseconds
  elapsed: number; // accumulated elapsed time in ms
  startedAt: number | null; // timestamp when timer was started/resumed
  status: TimerStatus;
}

// Session configuration
export interface SessionConfig {
  focusDuration: number; // in minutes (5-120)
  breakDuration: number; // in minutes (1-30)
  focusMode: FocusMode;
  soundEnabled: boolean;
}

// Participant info
export interface Participant {
  id: string;
  name: string;
  role: ParticipantRole;
  joinedAt: number; // timestamp
  isActive: boolean;
}

// Complete session state
export interface SessionState {
  id: string;
  name: string;
  code: string; // 6-character session code
  version: number; // incremented with each server-confirmed event
  timer: TimerState;
  config: SessionConfig;
  participants: Record<string, Participant>;
  hostId: string;
  createdAt: number;
  status: 'active' | 'ended';
}

// Event types enum
export enum EventType {
  SESSION_CREATED = 'SESSION_CREATED',
  TIMER_STARTED = 'TIMER_STARTED',
  TIMER_PAUSED = 'TIMER_PAUSED',
  TIMER_RESUMED = 'TIMER_RESUMED',
  TIMER_RESET = 'TIMER_RESET',
  CONFIG_UPDATED = 'CONFIG_UPDATED',
  PARTICIPANT_JOINED = 'PARTICIPANT_JOINED',
  PARTICIPANT_LEFT = 'PARTICIPANT_LEFT',
  SESSION_ENDED = 'SESSION_ENDED',
}

// Base event structure
export interface BaseEvent {
  id: string;
  type: EventType;
  sessionId: string;
  actorId: string;
  timestamp: number;
  baseVersion: number; // version this event was based on
}

// Event payloads
export interface SessionCreatedPayload {
  sessionName: string;
  hostId: string;
  hostName: string;
  config: SessionConfig;
  code: string;
}

export interface TimerStartedPayload {
  startedAt: number;
}

export interface TimerPausedPayload {
  elapsed: number;
}

export interface TimerResumedPayload {
  startedAt: number;
}

export interface TimerResetPayload {}

export interface ConfigUpdatedPayload {
  focusDuration?: number;
  breakDuration?: number;
  focusMode?: FocusMode;
  soundEnabled?: boolean;
}

export interface ParticipantJoinedPayload {
  participantId: string;
  participantName: string;
  joinedAt: number;
}

export interface ParticipantLeftPayload {
  participantId: string;
}

export interface SessionEndedPayload {}

// Typed events
export interface SessionCreatedEvent extends BaseEvent {
  type: EventType.SESSION_CREATED;
  payload: SessionCreatedPayload;
}

export interface TimerStartedEvent extends BaseEvent {
  type: EventType.TIMER_STARTED;
  payload: TimerStartedPayload;
}

export interface TimerPausedEvent extends BaseEvent {
  type: EventType.TIMER_PAUSED;
  payload: TimerPausedPayload;
}

export interface TimerResumedEvent extends BaseEvent {
  type: EventType.TIMER_RESUMED;
  payload: TimerResumedPayload;
}

export interface TimerResetEvent extends BaseEvent {
  type: EventType.TIMER_RESET;
  payload: TimerResetPayload;
}

export interface ConfigUpdatedEvent extends BaseEvent {
  type: EventType.CONFIG_UPDATED;
  payload: ConfigUpdatedPayload;
}

export interface ParticipantJoinedEvent extends BaseEvent {
  type: EventType.PARTICIPANT_JOINED;
  payload: ParticipantJoinedPayload;
}

export interface ParticipantLeftEvent extends BaseEvent {
  type: EventType.PARTICIPANT_LEFT;
  payload: ParticipantLeftPayload;
}

export interface SessionEndedEvent extends BaseEvent {
  type: EventType.SESSION_ENDED;
  payload: SessionEndedPayload;
}

// Union type of all focus events
export type FocusEvent =
  | SessionCreatedEvent
  | TimerStartedEvent
  | TimerPausedEvent
  | TimerResumedEvent
  | TimerResetEvent
  | ConfigUpdatedEvent
  | ParticipantJoinedEvent
  | ParticipantLeftEvent
  | SessionEndedEvent;

// Payload mapping for type-safe event creation
export type EventPayloadMap = {
  [EventType.SESSION_CREATED]: SessionCreatedPayload;
  [EventType.TIMER_STARTED]: TimerStartedPayload;
  [EventType.TIMER_PAUSED]: TimerPausedPayload;
  [EventType.TIMER_RESUMED]: TimerResumedPayload;
  [EventType.TIMER_RESET]: TimerResetPayload;
  [EventType.CONFIG_UPDATED]: ConfigUpdatedPayload;
  [EventType.PARTICIPANT_JOINED]: ParticipantJoinedPayload;
  [EventType.PARTICIPANT_LEFT]: ParticipantLeftPayload;
  [EventType.SESSION_ENDED]: SessionEndedPayload;
};

// Session state with metadata for local state management
export interface SessionStateWithMeta {
  session: SessionState | null;
  pendingEvents: FocusEvent[];
  appliedEventIds: Set<string>;
  lastConfirmedVersion: number;
}

// Server message types
export type ServerMessage =
  | { type: 'EVENT_ACCEPTED'; eventId: string; serverVersion: number }
  | { type: 'EVENT_REJECTED'; eventId: string; reason: string }
  | { type: 'EVENT_BROADCAST'; event: FocusEvent }
  | { type: 'FULL_STATE'; state: SessionState }
  | { type: 'PONG' }
  | { type: 'ERROR'; message: string };

// Client message types
export type ClientMessage =
  | { type: 'JOIN_SESSION'; sessionId: string; userId: string; userName: string }
  | { type: 'CREATE_SESSION'; userId: string; userName: string; config: SessionConfig; sessionName: string }
  | { type: 'SEND_EVENT'; event: FocusEvent }
  | { type: 'REQUEST_STATE'; sessionId: string }
  | { type: 'PING' };
