// Configuration constants

import { SessionConfig } from './types';

import { Platform } from 'react-native';

// Android emulator uses 10.0.2.2 to access host machine's localhost
const getServerHost = () => {
  if (__DEV__) {
    return Platform.OS === 'android' ? '10.0.2.2' : 'localhost';
  }
  return 'localhost'; // Update for production
};

// Server configuration
export const SERVER_CONFIG = {
  // WebSocket server URL - update for production
  WS_URL: `ws://${getServerHost()}:8080`,
  
  // HTTP server URL for REST endpoints (if any)
  HTTP_URL: `http://${getServerHost()}:8080`,
};

// Reconnection configuration
export const RECONNECT_CONFIG = {
  BASE_DELAY_MS: 1000,
  MAX_DELAY_MS: 30000,
  MAX_RETRIES: 10,
  JITTER_FACTOR: 0.3, // Add random jitter to prevent thundering herd
};

// Heartbeat configuration
export const HEARTBEAT_CONFIG = {
  INTERVAL_MS: 30000, // Send ping every 30 seconds
  TIMEOUT_MS: 10000, // Consider connection dead if no pong in 10 seconds
};

// Default session configuration
export const DEFAULT_SESSION_CONFIG: SessionConfig = {
  focusDuration: 25, // 25 minutes
  breakDuration: 5, // 5 minutes
  focusMode: 'pomodoro',
  soundEnabled: true,
};

// Session constraints
export const SESSION_CONSTRAINTS = {
  MIN_FOCUS_DURATION: 5, // minutes
  MAX_FOCUS_DURATION: 120, // minutes
  MIN_BREAK_DURATION: 1, // minutes
  MAX_BREAK_DURATION: 30, // minutes
  SESSION_CODE_LENGTH: 6,
  MAX_PARTICIPANTS: 50,
  SESSION_NAME_MAX_LENGTH: 50,
  PARTICIPANT_NAME_MAX_LENGTH: 30,
};

// Persistence configuration
export const PERSISTENCE_CONFIG = {
  DEBOUNCE_MS: 500, // Debounce state saves
  MAX_CACHED_EVENTS: 100, // Maximum events to cache locally
};

// Timer configuration
export const TIMER_CONFIG = {
  UPDATE_INTERVAL_MS: 1000, // Update timer display every second
  MINUTES_TO_MS: 60 * 1000,
};

// Storage keys
export const STORAGE_KEYS = {
  SESSION_STATE_PREFIX: 'session_state_',
  PENDING_EVENTS_PREFIX: 'pending_events_',
  APPLIED_EVENT_IDS_PREFIX: 'applied_event_ids_',
  LAST_USER_ID: 'last_user_id',
  LAST_USER_NAME: 'last_user_name',
  RECENT_SESSIONS: 'recent_sessions',
};
