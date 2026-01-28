// Connection Manager - Handles reconnection with exponential backoff

import { RECONNECT_CONFIG } from '../types/config';

export type ConnectionState = 'disconnected' | 'connecting' | 'connected' | 'reconnecting';

export interface ConnectionManagerCallbacks {
  onStateChange: (state: ConnectionState) => void;
  onReconnect: () => void;
}

export class ConnectionManager {
  private retryCount = 0;
  private reconnectTimeout: ReturnType<typeof setTimeout> | null = null;
  private state: ConnectionState = 'disconnected';
  private callbacks: ConnectionManagerCallbacks;

  constructor(callbacks: ConnectionManagerCallbacks) {
    this.callbacks = callbacks;
  }

  /**
   * Get current connection state
   */
  getState(): ConnectionState {
    return this.state;
  }

  /**
   * Update connection state
   */
  setState(newState: ConnectionState): void {
    if (this.state !== newState) {
      this.state = newState;
      this.callbacks.onStateChange(newState);
    }
  }

  /**
   * Called when connection is established
   */
  onConnected(): void {
    this.resetRetryCount();
    this.setState('connected');
  }

  /**
   * Called when connection is lost
   */
  onDisconnected(shouldReconnect = true): void {
    this.cancelReconnect();

    if (shouldReconnect && this.retryCount < RECONNECT_CONFIG.MAX_RETRIES) {
      this.setState('reconnecting');
      this.scheduleReconnect();
    } else {
      this.setState('disconnected');
    }
  }

  /**
   * Schedule a reconnection attempt
   */
  scheduleReconnect(): void {
    if (this.reconnectTimeout) {
      return; // Already scheduled
    }

    const delay = this.getNextDelay();
    console.log(`Scheduling reconnect in ${delay}ms (attempt ${this.retryCount + 1})`);

    this.reconnectTimeout = setTimeout(() => {
      this.reconnectTimeout = null;
      this.retryCount++;
      this.setState('connecting');
      this.callbacks.onReconnect();
    }, delay);
  }

  /**
   * Cancel pending reconnection
   */
  cancelReconnect(): void {
    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
      this.reconnectTimeout = null;
    }
  }

  /**
   * Reset retry count (call after successful connection)
   */
  resetRetryCount(): void {
    this.retryCount = 0;
  }

  /**
   * Calculate next delay with exponential backoff and jitter
   */
  getNextDelay(): number {
    const exponentialDelay =
      RECONNECT_CONFIG.BASE_DELAY_MS * Math.pow(2, this.retryCount);
    const cappedDelay = Math.min(exponentialDelay, RECONNECT_CONFIG.MAX_DELAY_MS);

    // Add jitter to prevent thundering herd
    const jitter = cappedDelay * RECONNECT_CONFIG.JITTER_FACTOR * Math.random();
    return Math.floor(cappedDelay + jitter);
  }

  /**
   * Get current retry count
   */
  getRetryCount(): number {
    return this.retryCount;
  }

  /**
   * Check if should keep trying
   */
  shouldRetry(): boolean {
    return this.retryCount < RECONNECT_CONFIG.MAX_RETRIES;
  }

  /**
   * Cleanup
   */
  dispose(): void {
    this.cancelReconnect();
    this.setState('disconnected');
  }
}
