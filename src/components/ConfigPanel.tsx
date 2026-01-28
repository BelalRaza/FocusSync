// Config Panel - Host-editable session configuration

import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  Switch,
} from 'react-native';
import Slider from '@react-native-community/slider';
import { useSession, useIsHost } from '../state/SessionContext';
import { EventType, FocusMode } from '../types';
import { SESSION_CONSTRAINTS } from '../types/config';

interface ConfigPanelProps {
  visible: boolean;
  onClose: () => void;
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

const ConfigPanel: React.FC<ConfigPanelProps> = ({ visible, onClose }) => {
  const { session, createAndDispatchEvent } = useSession();
  const isHost = useIsHost();

  const [focusDuration, setFocusDuration] = useState(
    session?.config.focusDuration ?? 25
  );
  const [breakDuration, setBreakDuration] = useState(
    session?.config.breakDuration ?? 5
  );
  const [focusMode, setFocusMode] = useState<FocusMode>(
    session?.config.focusMode ?? 'pomodoro'
  );
  const [soundEnabled, setSoundEnabled] = useState(
    session?.config.soundEnabled ?? true
  );

  const handleSave = useCallback(() => {
    if (!isHost) return;

    createAndDispatchEvent(EventType.CONFIG_UPDATED, {
      focusDuration,
      breakDuration,
      focusMode,
      soundEnabled,
    });

    onClose();
  }, [
    isHost,
    createAndDispatchEvent,
    focusDuration,
    breakDuration,
    focusMode,
    soundEnabled,
    onClose,
  ]);

  const handleFocusModeChange = (mode: FocusMode) => {
    setFocusMode(mode);
    
    // Set default durations for Pomodoro
    if (mode === 'pomodoro') {
      setFocusDuration(25);
      setBreakDuration(5);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.container}>
          <View style={styles.header}>
            <Text style={styles.title}>Session Settings</Text>
            <TouchableOpacity onPress={onClose}>
              <Text style={styles.closeButton}>Close</Text>
            </TouchableOpacity>
          </View>

          {/* Focus Mode Selection */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Focus Mode</Text>
            <View style={styles.modeContainer}>
              {FOCUS_MODES.map((mode) => (
                <TouchableOpacity
                  key={mode.value}
                  style={[
                    styles.modeButton,
                    focusMode === mode.value && styles.modeButtonActive,
                  ]}
                  onPress={() => handleFocusModeChange(mode.value)}
                  disabled={!isHost}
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

          {/* Duration Sliders (only for custom mode) */}
          {focusMode !== 'infinite' && (
            <>
              <View style={styles.section}>
                <View style={styles.sliderHeader}>
                  <Text style={styles.sectionTitle}>Focus Duration</Text>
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
                  disabled={!isHost || focusMode === 'pomodoro'}
                />
              </View>

              <View style={styles.section}>
                <View style={styles.sliderHeader}>
                  <Text style={styles.sectionTitle}>Break Duration</Text>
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
                  disabled={!isHost || focusMode === 'pomodoro'}
                />
              </View>
            </>
          )}

          {/* Sound Toggle */}
          <View style={styles.section}>
            <View style={styles.toggleRow}>
              <Text style={styles.sectionTitle}>Sound Effects</Text>
              <Switch
                value={soundEnabled}
                onValueChange={setSoundEnabled}
                trackColor={{ false: '#374151', true: '#22C55E' }}
                thumbColor="#FFFFFF"
                disabled={!isHost}
              />
            </View>
          </View>

          {/* Save Button */}
          {isHost && (
            <TouchableOpacity style={styles.saveButton} onPress={handleSave}>
              <Text style={styles.saveButtonText}>Save Changes</Text>
            </TouchableOpacity>
          )}

          {!isHost && (
            <Text style={styles.readOnlyText}>
              Only the host can change settings
            </Text>
          )}
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'flex-end',
  },
  container: {
    backgroundColor: '#1F2937',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: '80%',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: 'bold',
  },
  closeButton: {
    color: '#3B82F6',
    fontSize: 16,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 12,
  },
  modeContainer: {
    flexDirection: 'row',
    gap: 8,
  },
  modeButton: {
    flex: 1,
    padding: 12,
    backgroundColor: '#374151',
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
  },
  saveButton: {
    backgroundColor: '#22C55E',
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 12,
  },
  saveButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
  readOnlyText: {
    color: '#6B7280',
    textAlign: 'center',
    marginTop: 12,
  },
});

export default ConfigPanel;
