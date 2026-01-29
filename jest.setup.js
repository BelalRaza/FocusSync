// Mock react-native-mmkv
jest.mock('react-native-mmkv', () => {
  const storage = new Map();
  return {
    MMKV: jest.fn(),
    createMMKV: jest.fn().mockReturnValue({
      set: jest.fn((key, value) => storage.set(key, value)),
      getString: jest.fn(key => storage.get(key)),
      getNumber: jest.fn(key => storage.get(key)),
      getBoolean: jest.fn(key => storage.get(key)),
      delete: jest.fn(key => storage.delete(key)),
      remove: jest.fn(key => storage.delete(key)), // Mock remove as alias to delete
      clearAll: jest.fn(() => storage.clear()),
      getAllKeys: jest.fn(() => Array.from(storage.keys())),
      addOnValueChangedListener: jest.fn(() => ({ remove: jest.fn() })),
    }),
  };
});

// Mock react-native-safe-area-context
import mockSafeAreaContext from 'react-native-safe-area-context/jest/mock';
jest.mock('react-native-safe-area-context', () => mockSafeAreaContext);

// Mock react-native-screens
jest.mock('react-native-screens', () => {
  const React = require('react');
  const View = require('react-native').View;
  return {
    enableScreens: jest.fn(),
    enableFreeze: jest.fn(),
    Screen: React.forwardRef(({ children, ...props }, ref) => (
      <View {...props} ref={ref}>
        {children}
      </View>
    )),
    ScreenContainer: React.forwardRef(({ children, ...props }, ref) => (
      <View {...props} ref={ref}>
        {children}
      </View>
    )),
    ScreenStack: React.forwardRef(({ children, ...props }, ref) => (
      <View {...props} ref={ref}>
        {children}
      </View>
    )),
    ScreenStackItem: React.forwardRef(({ children, ...props }, ref) => (
      <View {...props} ref={ref}>
        {children}
      </View>
    )),
    ScreenStackHeaderConfig: React.forwardRef(({ children, ...props }, ref) => (
      <View {...props} ref={ref}>
        {children}
      </View>
    )),
    ScreenStackHeaderSubview: React.forwardRef(
      ({ children, ...props }, ref) => (
        <View {...props} ref={ref}>
          {children}
        </View>
      ),
    ),
    ScreenStackHeaderRightView: React.forwardRef(
      ({ children, ...props }, ref) => (
        <View {...props} ref={ref}>
          {children}
        </View>
      ),
    ),
    ScreenStackHeaderLeftView: React.forwardRef(
      ({ children, ...props }, ref) => (
        <View {...props} ref={ref}>
          {children}
        </View>
      ),
    ),
    ScreenStackHeaderTitleView: React.forwardRef(
      ({ children, ...props }, ref) => (
        <View {...props} ref={ref}>
          {children}
        </View>
      ),
    ),
    ScreenStackHeaderCenterView: React.forwardRef(
      ({ children, ...props }, ref) => (
        <View {...props} ref={ref}>
          {children}
        </View>
      ),
    ),
    ScreenStackHeaderSearchBarView: React.forwardRef(
      ({ children, ...props }, ref) => (
        <View {...props} ref={ref}>
          {children}
        </View>
      ),
    ),
    compatibilityFlags: {
      usesNewAndroidHeaderHeightImplementation: true,
    },
  };
});
