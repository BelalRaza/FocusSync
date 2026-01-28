// Sync Manager - Central coordinator for real-time sync

import {
  FocusEvent,
  SessionState,
  ServerMessage,
  ClientMessage,
  SessionConfig,
} from '../types';
import { SERVER_CONFIG } from '../types/config';
import { ConnectionManager, ConnectionState } from './ConnectionManager';
import { EventQueue } from './EventQueue';
import { HeartbeatManager } from './heartbeat';

export interface SyncManagerCallbacks {
  onConnected: () => void;
  onDisconnected: () => void;
  onConnectionStateChange: (state: ConnectionState) => void;
  onEventAccepted: (eventId: string, serverVersion: number) => void;
  onEventRejected: (eventId: string, reason: string) => void;
  onEventBroadcast: (event: FocusEvent) => void;
  onFullState: (state: SessionState) => void;
  onError: (message: string) => void;
}

export class SyncManager {
  private ws: WebSocket | null = null;
  private connectionManager: ConnectionManager;
  private eventQueue: EventQueue;
  private heartbeat: HeartbeatManager;
  private callbacks: SyncManagerCallbacks;

  private sessionId: string | null = null;
  private userId: string | null = null;
  private userName: string | null = null;

  constructor(callbacks: SyncManagerCallbacks) {
    this.callbacks = callbacks;
    this.eventQueue = new EventQueue();

    this.connectionManager = new ConnectionManager({
      onStateChange: (state) => {
        callbacks.onConnectionStateChange(state);
      },
      onReconnect: () => {
        this.reconnect();
      },
    });

    this.heartbeat = new HeartbeatManager({
      sendPing: () => {
        this.send({ type: 'PING' });
      },
      onTimeout: () => {
        console.warn('Heartbeat timeout, reconnecting...');
        this.handleDisconnect();
      },
    });
  }

  /**
   * Connect to a session (create or join)
   */
  connect(sessionId: string, userId: string, userName: string): void {
    this.sessionId = sessionId;
    this.userId = userId;
    this.userName = userName;

    this.connectionManager.setState('connecting');
    this.createWebSocket();
  }

  /**
   * Create a new session
   */
  createSession(
    userId: string,
    userName: string,
    sessionName: string,
    config: SessionConfig
  ): void {
    this.userId = userId;
    this.userName = userName;

    this.connectionManager.setState('connecting');
    this.createWebSocket(() => {
      this.send({
        type: 'CREATE_SESSION',
        userId,
        userName,
        sessionName,
        config,
      });
    });
  }

  /**
   * Join an existing session by code
   */
  joinSession(sessionCode: string, userId: string, userName: string): void {
    this.sessionId = sessionCode;
    this.userId = userId;
    this.userName = userName;

    this.connectionManager.setState('connecting');
    this.createWebSocket(() => {
      this.send({
        type: 'JOIN_SESSION',
        sessionId: sessionCode,
        userId,
        userName,
      });
    });
  }

  /**
   * Create WebSocket connection
   */
  private createWebSocket(onOpen?: () => void): void {
    if (this.ws) {
      this.ws.close();
    }

    this.ws = new WebSocket(SERVER_CONFIG.WS_URL);

    this.ws.onopen = () => {
      console.log('WebSocket connected');
      this.connectionManager.onConnected();
      this.heartbeat.start();
      this.callbacks.onConnected();

      if (onOpen) {
        onOpen();
      } else if (this.sessionId) {
        // Rejoin session after reconnect
        this.send({
          type: 'JOIN_SESSION',
          sessionId: this.sessionId,
          userId: this.userId!,
          userName: this.userName!,
        });
      }

      // Resend any pending events
      this.flushEventQueue();
    };

    this.ws.onmessage = (event) => {
      try {
        const message: ServerMessage = JSON.parse(event.data);
        this.handleMessage(message);
      } catch (error) {
        console.error('Failed to parse server message:', error);
      }
    };

    this.ws.onclose = () => {
      console.log('WebSocket closed');
      this.handleDisconnect();
    };

    this.ws.onerror = (error) => {
      console.error('WebSocket error:', error);
    };
  }

  /**
   * Handle disconnect
   */
  private handleDisconnect(): void {
    this.heartbeat.stop();
    this.ws = null;
    this.callbacks.onDisconnected();
    this.connectionManager.onDisconnected(true);
  }

  /**
   * Reconnect to server
   */
  private reconnect(): void {
    this.createWebSocket();
  }

  /**
   * Handle incoming server message
   */
  private handleMessage(message: ServerMessage): void {
    switch (message.type) {
      case 'EVENT_ACCEPTED':
        this.eventQueue.confirmEvent(message.eventId);
        this.callbacks.onEventAccepted(message.eventId, message.serverVersion);
        break;

      case 'EVENT_REJECTED':
        this.eventQueue.rejectEvent(message.eventId, message.reason);
        this.callbacks.onEventRejected(message.eventId, message.reason);
        break;

      case 'EVENT_BROADCAST':
        this.callbacks.onEventBroadcast(message.event);
        break;

      case 'FULL_STATE':
        this.sessionId = message.state.id;
        this.callbacks.onFullState(message.state);
        break;

      case 'PONG':
        this.heartbeat.onPong();
        break;

      case 'ERROR':
        this.callbacks.onError(message.message);
        break;
    }
  }

  /**
   * Send an event to the server
   */
  sendEvent(event: FocusEvent): void {
    // Add to queue first
    this.eventQueue.queueEvent(event);

    // Try to send immediately if connected
    if (this.isConnected()) {
      this.sendEventFromQueue(event);
    }
  }

  /**
   * Send event from queue
   */
  private sendEventFromQueue(event: FocusEvent): void {
    this.send({
      type: 'SEND_EVENT',
      event,
    });
    this.eventQueue.markSent(event.id);
  }

  /**
   * Flush pending events after reconnect
   */
  private flushEventQueue(): void {
    const unsentEvents = this.eventQueue.getUnsentEvents();
    unsentEvents.forEach((event) => {
      this.sendEventFromQueue(event);
    });
  }

  /**
   * Request full state from server
   */
  requestFullState(): void {
    if (this.sessionId) {
      this.send({
        type: 'REQUEST_STATE',
        sessionId: this.sessionId,
      });
    }
  }

  /**
   * Send a message to the server
   */
  private send(message: ClientMessage): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(message));
    }
  }

  /**
   * Disconnect from server
   */
  disconnect(): void {
    this.heartbeat.stop();
    this.connectionManager.dispose();

    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }

    this.sessionId = null;
    this.userId = null;
    this.userName = null;
    this.eventQueue.clear();
  }

  /**
   * Check if connected
   */
  isConnected(): boolean {
    return this.ws?.readyState === WebSocket.OPEN;
  }

  /**
   * Get connection state
   */
  getConnectionState(): ConnectionState {
    return this.connectionManager.getState();
  }

  /**
   * Get pending event count
   */
  getPendingCount(): number {
    return this.eventQueue.pendingCount();
  }

  /**
   * Get current session ID
   */
  getSessionId(): string | null {
    return this.sessionId;
  }

  /**
   * Get event queue for persistence
   */
  getEventQueue(): EventQueue {
    return this.eventQueue;
  }
}
