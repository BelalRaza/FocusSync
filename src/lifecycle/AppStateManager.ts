// App State Manager - Handles app lifecycle events

import { AppState, AppStateStatus } from 'react-native';
import { SyncManager } from '../sync/SyncManager';

export type LifecycleCallback = () => void;

export class AppStateManager {
  private listeners: Map<string, LifecycleCallback> = new Map();
  private foregroundListeners: Set<LifecycleCallback> = new Set();
  private backgroundListeners: Set<LifecycleCallback> = new Set();
  private currentState: AppStateStatus;
  private syncManager: SyncManager | null = null;
  private subscription: ReturnType<typeof AppState.addEventListener> | null = null;

  constructor() {
    this.currentState = AppState.currentState;
    this.setupListeners();
  }

  /**
   * Set up app state change listeners
   */
  private setupListeners(): void {
    this.subscription = AppState.addEventListener('change', (nextAppState) => {
      const previousState = this.currentState;
      this.currentState = nextAppState;

      // Detect foreground transition
      if (
        (previousState === 'inactive' || previousState === 'background') &&
        nextAppState === 'active'
      ) {
        this.handleForeground();
      }

      // Detect background transition
      if (
        previousState === 'active' &&
        (nextAppState === 'inactive' || nextAppState === 'background')
      ) {
        this.handleBackground();
      }
    });
  }

  /**
   * Handle app coming to foreground
   */
  private handleForeground(): void {
    console.log('App came to foreground');

    // Notify all foreground listeners
    this.foregroundListeners.forEach((callback) => {
      try {
        callback();
      } catch (error) {
        console.error('Foreground listener error:', error);
      }
    });

    // Reconnect sync manager if registered
    if (this.syncManager) {
      // SyncManager will handle reconnection
    }
  }

  /**
   * Handle app going to background
   */
  private handleBackground(): void {
    console.log('App went to background');

    // Notify all background listeners
    this.backgroundListeners.forEach((callback) => {
      try {
        callback();
      } catch (error) {
        console.error('Background listener error:', error);
      }
    });

    // Note: We don't disconnect WebSocket immediately to allow
    // for quick return to foreground. The server will handle
    // cleanup if the app is killed.
  }

  /**
   * Register a callback for when app comes to foreground
   */
  onForeground(callback: LifecycleCallback): () => void {
    this.foregroundListeners.add(callback);
    return () => {
      this.foregroundListeners.delete(callback);
    };
  }

  /**
   * Register a callback for when app goes to background
   */
  onBackground(callback: LifecycleCallback): () => void {
    this.backgroundListeners.add(callback);
    return () => {
      this.backgroundListeners.delete(callback);
    };
  }

  /**
   * Register sync manager for lifecycle integration
   */
  registerSyncManager(syncManager: SyncManager): void {
    this.syncManager = syncManager;
  }

  /**
   * Unregister sync manager
   */
  unregisterSyncManager(): void {
    this.syncManager = null;
  }

  /**
   * Get current app state
   */
  getCurrentState(): AppStateStatus {
    return this.currentState;
  }

  /**
   * Check if app is in foreground
   */
  isInForeground(): boolean {
    return this.currentState === 'active';
  }

  /**
   * Check if app is in background
   */
  isInBackground(): boolean {
    return this.currentState === 'background';
  }

  /**
   * Clean up listeners
   */
  dispose(): void {
    if (this.subscription) {
      this.subscription.remove();
      this.subscription = null;
    }
    this.foregroundListeners.clear();
    this.backgroundListeners.clear();
    this.syncManager = null;
  }
}

// Singleton instance
let appStateManagerInstance: AppStateManager | null = null;

/**
 * Get the singleton AppStateManager instance
 */
export function getAppStateManager(): AppStateManager {
  if (!appStateManagerInstance) {
    appStateManagerInstance = new AppStateManager();
  }
  return appStateManagerInstance;
}
