// Create Session Screen - Configure and create a new session

import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Alert,
} from 'react-native';
import Slider from '@react-native-community/slider';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RouteProp } from '@react-navigation/native';
import { SessionConfig, FocusMode } from '../types';
import { DEFAULT_SESSION_CONFIG, SESSION_CONSTRAINTS } from '../types/config';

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

type CreateSessionScreenNavigationProp = NativeStackNavigationProp<
  RootStackParamList,
  'CreateSession'
>;

type CreateSessionScreenRouteProp = RouteProp<
  RootStackParamList,
  'CreateSession'
>;

interface CreateSessionScreenProps {
  navigation: CreateSessionScreenNavigationProp;
  route: CreateSessionScreenRouteProp;
}

const FOCUS_MODES: { value: FocusMode; label: string; description: string }[] = [
  {
    value: 'pomodoro',
    label: 'Pomodoro',
    description: '25 min focus, 5 min break',
  },
  {
    value: 'custom',
    label: 'Custom',
    description: 'Set your own duration',
  },
  {
    value: 'infinite',
    label: 'Infinite',
    description: 'No time limit',
  },
];

const CreateSessionScreen: React.FC<CreateSessionScreenProps> = ({
  navigation,
  route,
}) => {
  const { userId, userName } = route.params;

  const [sessionName, setSessionName] = useState('Focus Session');
  const [focusMode, setFocusMode] = useState<FocusMode>('pomodoro');
  const [focusDuration, setFocusDuration] = useState(
    DEFAULT_SESSION_CONFIG.focusDuration
  );
  const [breakDuration, setBreakDuration] = useState(
    DEFAULT_SESSION_CONFIG.breakDuration
  );
  const [soundEnabled, setSoundEnabled] = useState(
    DEFAULT_SESSION_CONFIG.soundEnabled
  );

  const handleFocusModeChange = (mode: FocusMode) => {
    setFocusMode(mode);
    if (mode === 'pomodoro') {
      setFocusDuration(25);
      setBreakDuration(5);
    }
  };

  const handleCreateSession = useCallback(() => {
    if (!sessionName.trim()) {
      Alert.alert('Error', 'Please enter a session name');
      return;
    }

    const config: SessionConfig = {
      focusDuration,
      breakDuration,
      focusMode,
      soundEnabled,
    };

    navigation.replace('Session', {
      userId,
      userName,
      isHost: true,
      sessionName: sessionName.trim(),
      config,
    });
  }, [
    sessionName,
    focusDuration,
    breakDuration,
    focusMode,
    soundEnabled,
    userId,
    userName,
    navigation,
  ]);

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>Create Session</Text>
          <Text style={styles.subtitle}>
            Configure your focus session settings
          </Text>
        </View>

        {/* Session Name */}
        <View style={styles.section}>
          <Text style={styles.label}>Session Name</Text>
          <TextInput
            style={styles.input}
            value={sessionName}
            onChangeText={setSessionName}
            placeholder="Enter session name"
            placeholderTextColor="#6B7280"
            maxLength={SESSION_CONSTRAINTS.SESSION_NAME_MAX_LENGTH}
          />
        </View>

        {/* Focus Mode Selection */}
        <View style={styles.section}>
          <Text style={styles.label}>Focus Mode</Text>
          <View style={styles.modeContainer}>
            {FOCUS_MODES.map((mode) => (
              <TouchableOpacity
                key={mode.value}
                style={[
                  styles.modeButton,
                  focusMode === mode.value && styles.modeButtonActive,
                ]}
                onPress={() => handleFocusModeChange(mode.value)}
              >
                <Text
                  style={[
                    styles.modeLabel,
                    focusMode === mode.value && styles.modeLabelActive,
                  ]}
                >
                  {mode.label}
                </Text>
                <Text style={styles.modeDescription}>{mode.description}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Duration Settings */}
        {focusMode !== 'infinite' && (
          <>
            <View style={styles.section}>
              <View style={styles.sliderHeader}>
                <Text style={styles.label}>Focus Duration</Text>
                <Text style={styles.durationValue}>{focusDuration} min</Text>
              </View>
              <Slider
                style={styles.slider}
                minimumValue={SESSION_CONSTRAINTS.MIN_FOCUS_DURATION}
                maximumValue={SESSION_CONSTRAINTS.MAX_FOCUS_DURATION}
                step={5}
                value={focusDuration}
                onValueChange={setFocusDuration}
                minimumTrackTintColor="#22C55E"
                maximumTrackTintColor="#374151"
                thumbTintColor="#22C55E"
                disabled={focusMode === 'pomodoro'}
              />
            </View>

            <View style={styles.section}>
              <View style={styles.sliderHeader}>
                <Text style={styles.label}>Break Duration</Text>
                <Text style={styles.durationValue}>{breakDuration} min</Text>
              </View>
              <Slider
                style={styles.slider}
                minimumValue={SESSION_CONSTRAINTS.MIN_BREAK_DURATION}
                maximumValue={SESSION_CONSTRAINTS.MAX_BREAK_DURATION}
                step={1}
                value={breakDuration}
                onValueChange={setBreakDuration}
                minimumTrackTintColor="#3B82F6"
                maximumTrackTintColor="#374151"
                thumbTintColor="#3B82F6"
                disabled={focusMode === 'pomodoro'}
              />
            </View>
          </>
        )}

        {/* Sound Toggle */}
        <TouchableOpacity
          style={styles.toggleRow}
          onPress={() => setSoundEnabled(!soundEnabled)}
        >
          <Text style={styles.label}>Sound Effects</Text>
          <View
            style={[
              styles.toggle,
              soundEnabled ? styles.toggleOn : styles.toggleOff,
            ]}
          >
            <View
              style={[
                styles.toggleThumb,
                soundEnabled ? styles.toggleThumbOn : styles.toggleThumbOff,
              ]}
            />
          </View>
        </TouchableOpacity>

        {/* Create Button */}
        <TouchableOpacity
          style={styles.createButton}
          onPress={handleCreateSession}
        >
          <Text style={styles.createButtonText}>Start Session</Text>
        </TouchableOpacity>

        {/* Cancel Button */}
        <TouchableOpacity
          style={styles.cancelButton}
          onPress={() => navigation.goBack()}
        >
          <Text style={styles.cancelButtonText}>Cancel</Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#111827',
  },
  scrollView: {
    flex: 1,
  },
  content: {
    padding: 20,
    paddingBottom: 40,
  },
  header: {
    marginBottom: 32,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#9CA3AF',
  },
  section: {
    marginBottom: 24,
  },
  label: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 12,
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
  modeContainer: {
    flexDirection: 'row',
    gap: 8,
  },
  modeButton: {
    flex: 1,
    padding: 12,
    backgroundColor: '#1F2937',
    borderRadius: 12,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  modeButtonActive: {
    borderColor: '#22C55E',
    backgroundColor: '#22C55E20',
  },
  modeLabel: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 4,
  },
  modeLabelActive: {
    color: '#22C55E',
  },
  modeDescription: {
    color: '#9CA3AF',
    fontSize: 11,
  },
  sliderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  durationValue: {
    color: '#22C55E',
    fontSize: 16,
    fontWeight: '600',
  },
  slider: {
    width: '100%',
    height: 40,
  },
  toggleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 32,
    paddingVertical: 8,
  },
  toggle: {
    width: 52,
    height: 32,
    borderRadius: 16,
    padding: 2,
    justifyContent: 'center',
  },
  toggleOn: {
    backgroundColor: '#22C55E',
  },
  toggleOff: {
    backgroundColor: '#374151',
  },
  toggleThumb: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
  },
  toggleThumbOn: {
    alignSelf: 'flex-end',
  },
  toggleThumbOff: {
    alignSelf: 'flex-start',
  },
  createButton: {
    backgroundColor: '#22C55E',
    paddingVertical: 18,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 12,
  },
  createButtonText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: 'bold',
  },
  cancelButton: {
    paddingVertical: 16,
    alignItems: 'center',
  },
  cancelButtonText: {
    color: '#9CA3AF',
    fontSize: 16,
  },
});

export default CreateSessionScreen;
