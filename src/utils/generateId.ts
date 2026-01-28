// Generate ID utilities

import { v4 as uuidv4 } from 'uuid';

/**
 * Generate a UUID v4 for event and session IDs
 */
export function generateId(): string {
  return uuidv4();
}

/**
 * Generate a shorter ID (for display purposes)
 */
export function generateShortId(length: number = 8): string {
  return uuidv4().replace(/-/g, '').substring(0, length);
}

/**
 * Generate a session code (6 alphanumeric characters)
 */
export function generateSessionCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}
