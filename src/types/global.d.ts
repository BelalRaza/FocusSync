// Type declarations for FocusSync

// Extend global to include __DEV__
declare const __DEV__: boolean;

// Timeout type that works in both Node and React Native
type TimeoutId = ReturnType<typeof setTimeout>;
type IntervalId = ReturnType<typeof setInterval>;
