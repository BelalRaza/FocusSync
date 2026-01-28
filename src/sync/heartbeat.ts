// Heartbeat - Keep-alive mechanism for WebSocket connection

import { HEARTBEAT_CONFIG } from '../types/config';

export interface HeartbeatCallbacks {
  onTimeout: () => void;
  sendPing: () => void;
}

/**
 * Start heartbeat mechanism
 * Returns a cleanup function
 */
export function startHeartbeat(
  callbacks: HeartbeatCallbacks
): () => void {
  let pingInterval: ReturnType<typeof setInterval> | null = null;
  let pongTimeout: ReturnType<typeof setTimeout> | null = null;
  let isWaitingForPong = false;

  const sendPing = () => {
    if (isWaitingForPong) {
      // Still waiting for previous pong - connection may be dead
      console.warn('Heartbeat: No pong received, connection may be dead');
      cleanup();
      callbacks.onTimeout();
      return;
    }

    isWaitingForPong = true;
    callbacks.sendPing();

    // Set timeout for pong response
    pongTimeout = setTimeout(() => {
      console.warn('Heartbeat: Pong timeout');
      cleanup();
      callbacks.onTimeout();
    }, HEARTBEAT_CONFIG.TIMEOUT_MS);
  };

  const onPongReceived = () => {
    isWaitingForPong = false;
    if (pongTimeout) {
      clearTimeout(pongTimeout);
      pongTimeout = null;
    }
  };

  const cleanup = () => {
    if (pingInterval) {
      clearInterval(pingInterval);
      pingInterval = null;
    }
    if (pongTimeout) {
      clearTimeout(pongTimeout);
      pongTimeout = null;
    }
    isWaitingForPong = false;
  };

  // Start ping interval
  pingInterval = setInterval(sendPing, HEARTBEAT_CONFIG.INTERVAL_MS);

  // Return object with cleanup and pong handler
  return cleanup;
}

/**
 * Heartbeat manager class for more control
 */
export class HeartbeatManager {
  private pingInterval: ReturnType<typeof setInterval> | null = null;
  private pongTimeout: ReturnType<typeof setTimeout> | null = null;
  private isWaitingForPong = false;
  private callbacks: HeartbeatCallbacks;
  private isRunning = false;

  constructor(callbacks: HeartbeatCallbacks) {
    this.callbacks = callbacks;
  }

  /**
   * Start the heartbeat
   */
  start(): void {
    if (this.isRunning) {
      return;
    }

    this.isRunning = true;
    this.pingInterval = setInterval(
      () => this.sendPing(),
      HEARTBEAT_CONFIG.INTERVAL_MS
    );
  }

  /**
   * Stop the heartbeat
   */
  stop(): void {
    this.isRunning = false;

    if (this.pingInterval) {
      clearInterval(this.pingInterval);
      this.pingInterval = null;
    }

    if (this.pongTimeout) {
      clearTimeout(this.pongTimeout);
      this.pongTimeout = null;
    }

    this.isWaitingForPong = false;
  }

  /**
   * Call when pong is received
   */
  onPong(): void {
    this.isWaitingForPong = false;

    if (this.pongTimeout) {
      clearTimeout(this.pongTimeout);
      this.pongTimeout = null;
    }
  }

  /**
   * Send a ping
   */
  private sendPing(): void {
    if (!this.isRunning) {
      return;
    }

    if (this.isWaitingForPong) {
      // Still waiting for previous pong - connection may be dead
      console.warn('Heartbeat: No pong received for previous ping');
      this.stop();
      this.callbacks.onTimeout();
      return;
    }

    this.isWaitingForPong = true;
    this.callbacks.sendPing();

    // Set timeout for pong response
    this.pongTimeout = setTimeout(() => {
      if (this.isRunning && this.isWaitingForPong) {
        console.warn('Heartbeat: Pong timeout');
        this.stop();
        this.callbacks.onTimeout();
      }
    }, HEARTBEAT_CONFIG.TIMEOUT_MS);
  }

  /**
   * Check if heartbeat is running
   */
  isActive(): boolean {
    return this.isRunning;
  }
}
