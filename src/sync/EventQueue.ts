// Event Queue - Manages pending events with status tracking

import { FocusEvent } from '../types';

export type EventStatus = 'pending' | 'sent' | 'confirmed' | 'rejected';

export interface QueuedEvent {
  event: FocusEvent;
  status: EventStatus;
  sentAt?: number;
  confirmedAt?: number;
  rejectedAt?: number;
  rejectedReason?: string;
}

export type EventQueueListener = (queue: QueuedEvent[]) => void;

export class EventQueue {
  private queue: Map<string, QueuedEvent> = new Map();
  private listeners: Set<EventQueueListener> = new Set();

  /**
   * Add an event to the queue
   */
  queueEvent(event: FocusEvent): void {
    this.queue.set(event.id, {
      event,
      status: 'pending',
    });
    this.notifyListeners();
  }

  /**
   * Mark an event as sent
   */
  markSent(eventId: string): void {
    const queued = this.queue.get(eventId);
    if (queued) {
      queued.status = 'sent';
      queued.sentAt = Date.now();
      this.notifyListeners();
    }
  }

  /**
   * Confirm an event (received acknowledgment from server)
   */
  confirmEvent(eventId: string): void {
    const queued = this.queue.get(eventId);
    if (queued) {
      queued.status = 'confirmed';
      queued.confirmedAt = Date.now();
      // Remove confirmed events from queue after short delay
      setTimeout(() => {
        this.queue.delete(eventId);
        this.notifyListeners();
      }, 100);
      this.notifyListeners();
    }
  }

  /**
   * Reject an event
   */
  rejectEvent(eventId: string, reason: string): void {
    const queued = this.queue.get(eventId);
    if (queued) {
      queued.status = 'rejected';
      queued.rejectedAt = Date.now();
      queued.rejectedReason = reason;
      // Remove rejected events from queue after short delay
      setTimeout(() => {
        this.queue.delete(eventId);
        this.notifyListeners();
      }, 100);
      this.notifyListeners();
    }
  }

  /**
   * Get all pending events (not yet confirmed or rejected)
   */
  getPendingEvents(): FocusEvent[] {
    const pending: FocusEvent[] = [];
    this.queue.forEach((queued) => {
      if (queued.status === 'pending' || queued.status === 'sent') {
        pending.push(queued.event);
      }
    });
    return pending;
  }

  /**
   * Get events that need to be sent (status = pending)
   */
  getUnsentEvents(): FocusEvent[] {
    const unsent: FocusEvent[] = [];
    this.queue.forEach((queued) => {
      if (queued.status === 'pending') {
        unsent.push(queued.event);
      }
    });
    return unsent;
  }

  /**
   * Flush all pending events - reset sent events to pending for resend
   */
  flush(): void {
    this.queue.forEach((queued) => {
      if (queued.status === 'sent') {
        queued.status = 'pending';
        queued.sentAt = undefined;
      }
    });
    this.notifyListeners();
  }

  /**
   * Clear all events from the queue
   */
  clear(): void {
    this.queue.clear();
    this.notifyListeners();
  }

  /**
   * Get queue size
   */
  size(): number {
    return this.queue.size;
  }

  /**
   * Get pending count
   */
  pendingCount(): number {
    let count = 0;
    this.queue.forEach((queued) => {
      if (queued.status === 'pending' || queued.status === 'sent') {
        count++;
      }
    });
    return count;
  }

  /**
   * Check if an event exists in queue
   */
  hasEvent(eventId: string): boolean {
    return this.queue.has(eventId);
  }

  /**
   * Get event status
   */
  getEventStatus(eventId: string): EventStatus | null {
    const queued = this.queue.get(eventId);
    return queued?.status ?? null;
  }

  /**
   * Subscribe to queue changes
   */
  subscribe(listener: EventQueueListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /**
   * Notify listeners of queue changes
   */
  private notifyListeners(): void {
    const queueArray = Array.from(this.queue.values());
    this.listeners.forEach((listener) => listener(queueArray));
  }

  /**
   * Get all queued events for persistence
   */
  getAllEvents(): FocusEvent[] {
    const events: FocusEvent[] = [];
    this.queue.forEach((queued) => {
      events.push(queued.event);
    });
    return events;
  }

  /**
   * Restore queue from persisted events
   */
  restoreEvents(events: FocusEvent[]): void {
    events.forEach((event) => {
      this.queue.set(event.id, {
        event,
        status: 'pending',
      });
    });
    this.notifyListeners();
  }
}
