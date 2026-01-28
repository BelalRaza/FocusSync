// Home Screen - Entry point with join/create options

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { storage, RecentSession } from '../storage/Storage';
import { generateId } from '../utils/generateId';
import { formatRelativeTime } from '../utils/time';
import { useAlert } from '../components';

type RootStackParamList = {
  Home: undefined;
  CreateSession: { userId: string; userName: string };
  Session: { sessionCode: string; userId: string; userName: string; isHost: boolean };
};

type HomeScreenNavigationProp = NativeStackNavigationProp<
  RootStackParamList,
  'Home'
>;

interface HomeScreenProps {
  navigation: HomeScreenNavigationProp;
}

const HomeScreen: React.FC<HomeScreenProps> = ({ navigation }) => {
  const [sessionCode, setSessionCode] = useState('');
  const [userName, setUserName] = useState('');
  const [recentSessions, setRecentSessions] = useState<RecentSession[]>([]);
  const [userId, setUserId] = useState<string>('');
  const alert = useAlert();

  // Load user data and recent sessions on mount
  useEffect(() => {
    const savedUserId = storage.getLastUserId();
    const savedUserName = storage.getLastUserName();
    const sessions = storage.getRecentSessions();

    if (savedUserId) {
      setUserId(savedUserId);
    } else {
      const newUserId = generateId();
      setUserId(newUserId);
      storage.setLastUserId(newUserId);
    }

    if (savedUserName) {
      setUserName(savedUserName);
    }

    setRecentSessions(sessions);
  }, []);

  // Save user name when changed
  const handleUserNameChange = useCallback((name: string) => {
    setUserName(name);
    if (name.trim()) {
      storage.setLastUserName(name.trim());
    }
  }, []);

  // Handle join session
  const handleJoinSession = useCallback(() => {
    if (!sessionCode.trim()) {
      alert.show({
        title: 'Session Code Required',
        message: 'Please enter a valid session code to join.',
        type: 'warning',
        buttons: [{ text: 'OK', style: 'default' }],
      });
      return;
    }

    if (!userName.trim()) {
      alert.show({
        title: 'Name Required',
        message: 'Please enter your name so others can identify you.',
        type: 'warning',
        buttons: [{ text: 'OK', style: 'default' }],
      });
      return;
    }

    navigation.navigate('Session', {
      sessionCode: sessionCode.toUpperCase().trim(),
      userId,
      userName: userName.trim(),
      isHost: false,
    });
  }, [sessionCode, userName, userId, navigation, alert]);

  // Handle create session
  const handleCreateSession = useCallback(() => {
    if (!userName.trim()) {
      alert.show({
        title: 'Name Required',
        message: 'Please enter your name before creating a session.',
        type: 'warning',
        buttons: [{ text: 'OK', style: 'default' }],
      });
      return;
    }

    navigation.navigate('CreateSession', {
      userId,
      userName: userName.trim(),
    });
  }, [userName, userId, navigation, alert]);

  // Handle rejoin recent session
  const handleRejoinSession = useCallback(
    (session: RecentSession) => {
      if (!userName.trim()) {
        alert.show({
          title: 'Name Required',
          message: 'Please enter your name first to rejoin the session.',
          type: 'warning',
          buttons: [{ text: 'OK', style: 'default' }],
        });
        return;
      }

      navigation.navigate('Session', {
        sessionCode: session.code,
        userId,
        userName: userName.trim(),
        isHost: false,
      });
    },
    [userName, userId, navigation, alert]
  );

  // Handle remove recent session
  const handleRemoveRecent = useCallback((sessionId: string) => {
    storage.removeRecentSession(sessionId);
    setRecentSessions(storage.getRecentSessions());
  }, []);

  // Handle long press on recent session
  const handleRecentLongPress = useCallback(
    (session: RecentSession) => {
      alert.confirm(
        'Remove Session',
        'Remove this session from your history?',
        () => handleRemoveRecent(session.id)
      );
    },
    [alert, handleRemoveRecent]
  );

  const renderRecentSession = ({ item }: { item: RecentSession }) => (
    <TouchableOpacity
      style={styles.recentItem}
      onPress={() => handleRejoinSession(item)}
      onLongPress={() => handleRecentLongPress(item)}
    >
      <View style={styles.recentInfo}>
        <Text style={styles.recentName}>{item.name}</Text>
        <Text style={styles.recentCode}>Code: {item.code}</Text>
        <Text style={styles.recentTime}>
          {formatRelativeTime(item.lastJoinedAt)}
        </Text>
      </View>
      {item.isHost && (
        <View style={styles.hostBadge}>
          <Text style={styles.hostBadgeText}>Host</Text>
        </View>
      )}
    </TouchableOpacity>
  );

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>FocusSync</Text>
        <Text style={styles.subtitle}>
          Real-time collaborative focus sessions
        </Text>
      </View>

      {/* User Name Input */}
      <View style={styles.section}>
        <Text style={styles.label}>Your Name</Text>
        <TextInput
          style={styles.input}
          value={userName}
          onChangeText={handleUserNameChange}
          placeholder="Enter your name"
          placeholderTextColor="#6B7280"
          maxLength={30}
        />
      </View>

      {/* Join Session */}
      <View style={styles.section}>
        <Text style={styles.label}>Join Session</Text>
        <View style={styles.joinRow}>
          <TextInput
            style={[styles.input, styles.codeInput]}
            value={sessionCode}
            onChangeText={(text) => setSessionCode(text.toUpperCase())}
            placeholder="Enter code"
            placeholderTextColor="#6B7280"
            maxLength={6}
            autoCapitalize="characters"
          />
          <TouchableOpacity
            style={[styles.button, styles.joinButton]}
            onPress={handleJoinSession}
          >
            <Text style={styles.buttonText}>Join</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Create Session */}
      <TouchableOpacity
        style={[styles.button, styles.createButton]}
        onPress={handleCreateSession}
      >
        <Text style={styles.buttonText}>Create New Session</Text>
      </TouchableOpacity>

      {/* Recent Sessions */}
      {recentSessions.length > 0 && (
        <View style={styles.recentSection}>
          <Text style={styles.recentTitle}>Recent Sessions</Text>
          <FlatList
            data={recentSessions}
            renderItem={renderRecentSession}
            keyExtractor={(item) => item.id}
            style={styles.recentList}
            showsVerticalScrollIndicator={false}
          />
        </View>
      )}

      {/* Version Footer */}
      <View style={styles.versionContainer}>
        <Text style={styles.versionText}>v1.0.0</Text>
      </View>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#111827',
    padding: 20,
  },
  header: {
    alignItems: 'center',
    marginVertical: 40,
  },
  title: {
    fontSize: 36,
    fontWeight: 'bold',
    color: '#22C55E',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#9CA3AF',
    textAlign: 'center',
  },
  section: {
    marginBottom: 24,
  },
  label: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 8,
  },
  input: {
    backgroundColor: '#1F2937',
    borderRadius: 12,
    padding: 16,
    color: '#FFFFFF',
    fontSize: 16,
    borderWidth: 1,
    borderColor: '#374151',
  },
  joinRow: {
    flexDirection: 'row',
    gap: 12,
  },
  codeInput: {
    flex: 1,
    textAlign: 'center',
    letterSpacing: 4,
    fontWeight: '600',
  },
  button: {
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  joinButton: {
    backgroundColor: '#3B82F6',
  },
  createButton: {
    backgroundColor: '#22C55E',
    marginBottom: 24,
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
  recentSection: {
    flex: 1,
  },
  recentTitle: {
    color: '#9CA3AF',
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 12,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  recentList: {
    flex: 1,
  },
  recentItem: {
    backgroundColor: '#1F2937',
    borderRadius: 12,
    padding: 16,
    marginBottom: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  recentInfo: {
    flex: 1,
  },
  recentName: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  recentCode: {
    color: '#22C55E',
    fontSize: 14,
    fontWeight: '500',
    marginBottom: 2,
  },
  recentTime: {
    color: '#6B7280',
    fontSize: 12,
  },
  hostBadge: {
    backgroundColor: '#3B82F6',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  hostBadgeText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
  versionContainer: {
    alignItems: 'center',
    paddingVertical: 16,
  },
  versionText: {
    color: '#4B5563',
    fontSize: 12,
  },
});

export default HomeScreen;
