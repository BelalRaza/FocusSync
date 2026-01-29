// Session Screen - Main focus session view

import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  Share,
} from 'react-native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RouteProp } from '@react-navigation/native';
import { SessionProvider, useSession } from '../state/SessionContext';
import { SyncManager } from '../sync/SyncManager';
import {
  Timer,
  SessionControls,
  ParticipantList,
  ConfigPanel,
  useAlert,
} from '../components';
import { storage } from '../storage/Storage';
import { SessionConfig, FocusEvent, SessionState } from '../types';
import { ConnectionState } from '../sync/ConnectionManager';

type RootStackParamList = {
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

type SessionScreenNavigationProp = NativeStackNavigationProp<
  RootStackParamList,
  'Session'
>;

type SessionScreenRouteProp = RouteProp<RootStackParamList, 'Session'>;

interface SessionScreenProps {
  navigation: SessionScreenNavigationProp;
  route: SessionScreenRouteProp;
}

// Inner component that uses the session context and manages sync
const SessionScreenContent: React.FC<{
  navigation: SessionScreenNavigationProp;
  route: SessionScreenRouteProp;
  syncManagerRef: React.MutableRefObject<SyncManager | null>;
  connectionState: ConnectionState;
}> = ({ navigation, route: _route, syncManagerRef, connectionState }) => {
  const { session } = useSession();
  const [showConfig, setShowConfig] = useState(false);
  const alert = useAlert();

  // Handle session end
  const handleSessionEnd = useCallback(() => {
    alert.success(
      'Session Ended',
      'Great work! The focus session has been completed.',
    );
    setTimeout(() => navigation.replace('Home'), 1500);
  }, [navigation, alert]);

  // Handle leave session
  const handleLeaveSession = useCallback(() => {
    alert.confirm(
      'Leave Session',
      'Are you sure you want to leave? You can rejoin later using the session code.',
      () => {
        syncManagerRef.current?.disconnect();
        navigation.replace('Home');
      },
    );
  }, [navigation, syncManagerRef, alert]);

  // Handle share session code
  const handleShare = useCallback(async () => {
    if (!session) return;

    try {
      await Share.share({
        message: `Join my FocusSync session!\n\nSession: ${session.name}\nCode: ${session.code}`,
      });
    } catch (error) {
      console.error('Error sharing:', error);
    }
  }, [session]);

  // Render connection status
  const renderConnectionStatus = () => {
    let statusColor = '#6B7280';
    let statusText = 'Connecting...';

    switch (connectionState) {
      case 'connected':
        statusColor = '#22C55E';
        statusText = 'Connected';
        break;
      case 'connecting':
        statusColor = '#F59E0B';
        statusText = 'Connecting...';
        break;
      case 'reconnecting':
        statusColor = '#F59E0B';
        statusText = 'Reconnecting...';
        break;
      case 'disconnected':
        statusColor = '#EF4444';
        statusText = 'Disconnected';
        break;
    }

    return (
      <View style={styles.connectionStatus}>
        <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
        <Text style={[styles.statusText, { color: statusColor }]}>
          {statusText}
        </Text>
      </View>
    );
  };

  if (!session) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.loadingText}>
          {connectionState === 'connecting'
            ? 'Connecting to session...'
            : 'Loading session...'}
        </Text>
        {renderConnectionStatus()}
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#111827" />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={handleLeaveSession}>
          <Text style={styles.backButton}>Leave</Text>
        </TouchableOpacity>

        <View style={styles.headerCenter}>
          <Text style={styles.sessionName}>{session.name}</Text>
          <TouchableOpacity onPress={handleShare}>
            <Text style={styles.sessionCode}>Code: {session.code}</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity onPress={() => setShowConfig(true)}>
          <Text style={styles.settingsButton}>Settings</Text>
        </TouchableOpacity>
      </View>

      {/* Connection Status */}
      {renderConnectionStatus()}

      {/* Participants */}
      <ParticipantList compact />

      {/* Timer */}
      <View style={styles.timerContainer}>
        <Timer size="large" />
      </View>

      {/* Controls */}
      <SessionControls onSessionEnd={handleSessionEnd} />

      {/* Config Panel */}
      <ConfigPanel visible={showConfig} onClose={() => setShowConfig(false)} />
    </SafeAreaView>
  );
};

// Main Session Screen component - manages sync and wraps content with provider
const SessionScreen: React.FC<SessionScreenProps> = ({ navigation, route }) => {
  const { userId, userName, isHost, sessionCode, sessionName, config } =
    route.params;

  const syncManagerRef = useRef<SyncManager | null>(null);
  const [connectionState, setConnectionState] =
    useState<ConnectionState>('connecting');
  const [syncError, setSyncError] = useState<string | null>(null);

  // These refs hold the dispatch functions from context
  // We use refs to avoid recreating SyncManager when these change
  const dispatchRef = useRef<any>(null);
  const setConnectedRef = useRef<any>(null);

  // Handler for events created by user actions - forwards to SyncManager
  const handleEventCreated = useCallback((event: FocusEvent) => {
    console.log('Event created, sending to server:', event.type);
    syncManagerRef.current?.sendEvent(event);
  }, []);

  // Initialize sync manager once
  useEffect(() => {
    if (syncManagerRef.current) return;

    const syncManager = new SyncManager({
      onConnected: () => {
        console.log('Connected to server');
        setConnectedRef.current?.(true);
      },
      onDisconnected: () => {
        console.log('Disconnected from server');
        setConnectedRef.current?.(false);
      },
      onConnectionStateChange: state => {
        console.log('Connection state:', state);
        setConnectionState(state);
      },
      onEventAccepted: (eventId, serverVersion) => {
        console.log('Event accepted:', eventId, 'version:', serverVersion);
        dispatchRef.current?.({
          type: 'CONFIRM_EVENT',
          eventId,
          serverVersion,
        });
      },
      onEventRejected: (eventId, reason) => {
        console.warn('Event rejected:', eventId, 'reason:', reason);
        dispatchRef.current?.({ type: 'REJECT_EVENT', eventId, reason });
      },
      onEventBroadcast: (event: FocusEvent) => {
        console.log('Event broadcast:', event.type);
        dispatchRef.current?.({ type: 'APPLY_EVENT', event, source: 'server' });
      },
      onFullState: (state: SessionState) => {
        console.log('Received full state:', state.id);
        dispatchRef.current?.({ type: 'RECEIVE_FULL_STATE', state });
        storage.addRecentSession({
          id: state.id,
          name: state.name,
          code: state.code,
          isHost: state.hostId === userId,
          lastJoinedAt: Date.now(),
        });
      },
      onError: message => {
        console.error('Sync error:', message);
        setSyncError(message);
      },
    });

    syncManagerRef.current = syncManager;

    // Connect to session
    if (isHost && sessionName && config) {
      syncManager.createSession(userId, userName, sessionName, config);
    } else if (sessionCode) {
      syncManager.joinSession(sessionCode, userId, userName);
    }

    return () => {
      syncManager.disconnect();
      syncManagerRef.current = null;
    };
  }, [userId, userName, isHost, sessionCode, sessionName, config]);

  return (
    <SessionProvider initialUserId={userId} onEventCreated={handleEventCreated}>
      <SessionScreenContentWrapper
        navigation={navigation}
        route={route}
        syncManagerRef={syncManagerRef}
        connectionState={connectionState}
        dispatchRef={dispatchRef}
        setConnectedRef={setConnectedRef}
        syncError={syncError}
        clearSyncError={() => setSyncError(null)}
      />
    </SessionProvider>
  );
};

// Wrapper to connect context dispatch to refs
const SessionScreenContentWrapper: React.FC<{
  navigation: SessionScreenNavigationProp;
  route: SessionScreenRouteProp;
  syncManagerRef: React.MutableRefObject<SyncManager | null>;
  connectionState: ConnectionState;
  dispatchRef: React.MutableRefObject<any>;
  setConnectedRef: React.MutableRefObject<any>;
  syncError: string | null;
  clearSyncError: () => void;
}> = ({
  navigation,
  route,
  syncManagerRef,
  connectionState,
  dispatchRef,
  setConnectedRef,
  syncError,
  clearSyncError,
}) => {
  const { dispatch, setConnected, setUserId } = useSession();
  const { userId } = route.params;
  const alert = useAlert();

  // Keep refs updated with latest dispatch functions
  useEffect(() => {
    dispatchRef.current = dispatch;
    setConnectedRef.current = setConnected;
  }, [dispatch, setConnected, dispatchRef, setConnectedRef]);

  // Set user ID in context
  useEffect(() => {
    setUserId(userId);
  }, [userId, setUserId]);

  // Show sync errors using custom alert
  useEffect(() => {
    if (syncError) {
      // Check if session has ended or doesn't exist
      const errorLower = syncError.toLowerCase();
      if (errorLower.includes('ended') || errorLower.includes('not found')) {
        alert.show({
          title: 'Session Unavailable',
          message: 'This session has ended or no longer exists.',
          type: 'info',
          buttons: [
            {
              text: 'OK',
              style: 'default',
              onPress: () => {
                // Remove from recent sessions
                if (route.params.sessionCode) {
                  storage.removeRecentSessionByCode(route.params.sessionCode);
                }
                navigation.replace('Home');
              },
            },
          ],
        });
      } else {
        alert.error('Connection Error', syncError);
      }
      clearSyncError();
    }
  }, [syncError, alert, clearSyncError, navigation, route.params.sessionCode]);

  return (
    <SessionScreenContent
      navigation={navigation}
      route={route}
      syncManagerRef={syncManagerRef}
      connectionState={connectionState}
    />
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#111827',
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: '#111827',
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: '#FFFFFF',
    fontSize: 18,
    marginBottom: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#1F2937',
  },
  backButton: {
    color: '#EF4444',
    fontSize: 16,
    fontWeight: '600',
  },
  headerCenter: {
    alignItems: 'center',
  },
  sessionName: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  sessionCode: {
    color: '#22C55E',
    fontSize: 14,
    fontWeight: '600',
  },
  settingsButton: {
    color: '#3B82F6',
    fontSize: 16,
    fontWeight: '600',
  },
  connectionStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 8,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '500',
  },
  timerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 32,
  },
});

export default SessionScreen;
