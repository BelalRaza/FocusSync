/**
 * FocusSync - Real-Time Collaborative Focus Session Engine
 * 
 * @format
 */

import React from 'react';
import { StatusBar, StyleSheet } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import { HomeScreen, CreateSessionScreen, SessionScreen } from './src/screens';
import { AlertProvider } from './src/components';
import { SessionConfig } from './src/types';

// Navigation type definitions
export type RootStackParamList = {
  Home: undefined;
  CreateSession: { userId: string; userName: string };
  Session: {
    sessionCode?: string;
    userId: string;
    userName: string;
    isHost: boolean;
    sessionName?: string;
    config?: SessionConfig;
  };
};

const Stack = createNativeStackNavigator<RootStackParamList>();

function App(): React.JSX.Element {
  return (
    <SafeAreaProvider>
      <AlertProvider>
        <StatusBar barStyle="light-content" backgroundColor="#111827" />
        <NavigationContainer
          theme={{
            dark: true,
            colors: {
              primary: '#22C55E',
              background: '#111827',
              card: '#1F2937',
              text: '#FFFFFF',
              border: '#374151',
              notification: '#EF4444',
            },
            fonts: {
              regular: {
                fontFamily: 'System',
                fontWeight: '400',
              },
              medium: {
                fontFamily: 'System',
                fontWeight: '500',
              },
              bold: {
                fontFamily: 'System',
                fontWeight: '700',
              },
              heavy: {
                fontFamily: 'System',
                fontWeight: '900',
              },
            },
          }}
        >
          <Stack.Navigator
            initialRouteName="Home"
            screenOptions={{
              headerShown: false,
              contentStyle: styles.screenContent,
              animation: 'slide_from_right',
            }}
          >
            <Stack.Screen name="Home" component={HomeScreen} />
            <Stack.Screen name="CreateSession" component={CreateSessionScreen} />
            <Stack.Screen name="Session" component={SessionScreen} />
          </Stack.Navigator>
        </NavigationContainer>
      </AlertProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  screenContent: {
    backgroundColor: '#111827',
  },
});

export default App;
