// Session Controls - Host controls for timer management

import React, { useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import {
  useSession,
  useIsHost,
  useTimer,
  usePendingCount,
} from '../state/SessionContext';
import { useAlert } from './useAlert';
import { EventType } from '../types';
import { getElapsedFromTimestamp } from '../utils/time';

interface SessionControlsProps {
  onSessionEnd?: () => void;
}

const SessionControls: React.FC<SessionControlsProps> = ({ onSessionEnd }) => {
  const { createAndDispatchEvent, session } = useSession();
  const timer = useTimer();
  const isHost = useIsHost();
  const pendingCount = usePendingCount();
  const alert = useAlert();

  const handleStartTimer = useCallback(() => {
    createAndDispatchEvent(EventType.TIMER_STARTED, {
      startedAt: Date.now(),
    });
  }, [createAndDispatchEvent]);

  const handlePauseTimer = useCallback(() => {
    if (!timer) return;
    
    const elapsed = getElapsedFromTimestamp(timer.startedAt, timer.elapsed);
    createAndDispatchEvent(EventType.TIMER_PAUSED, {
      elapsed,
    });
  }, [createAndDispatchEvent, timer]);

  const handleResumeTimer = useCallback(() => {
    createAndDispatchEvent(EventType.TIMER_RESUMED, {
      startedAt: Date.now(),
    });
  }, [createAndDispatchEvent]);

  const handleResetTimer = useCallback(() => {
    alert.warning(
      'Reset Timer',
      'Are you sure you want to reset the timer? All progress will be lost.',
      () => {
        createAndDispatchEvent(EventType.TIMER_RESET, {});
      }
    );
  }, [createAndDispatchEvent, alert]);

  const handleEndSession = useCallback(() => {
    alert.confirm(
      'End Session',
      'Are you sure you want to end this session? This action cannot be undone.',
      () => {
        createAndDispatchEvent(EventType.SESSION_ENDED, {});
        onSessionEnd?.();
      }
    );
  }, [createAndDispatchEvent, onSessionEnd, alert]);

  if (!isHost) {
    return (
      <View style={styles.container}>
        <Text style={styles.participantText}>
          Waiting for host to control the timer...
        </Text>
        {pendingCount > 0 && (
          <Text style={styles.syncingText}>Syncing ({pendingCount})...</Text>
        )}
      </View>
    );
  }

  if (session?.status === 'ended') {
    return (
      <View style={styles.container}>
        <Text style={styles.endedText}>Session Ended</Text>
      </View>
    );
  }

  const renderTimerControls = () => {
    switch (timer?.status) {
      case 'idle':
        return (
          <TouchableOpacity
            style={[styles.button, styles.startButton]}
            onPress={handleStartTimer}
          >
            <Text style={styles.buttonText}>Start Focus</Text>
          </TouchableOpacity>
        );

      case 'active':
        return (
          <TouchableOpacity
            style={[styles.button, styles.pauseButton]}
            onPress={handlePauseTimer}
          >
            <Text style={styles.buttonText}>Pause</Text>
          </TouchableOpacity>
        );

      case 'paused':
        return (
          <TouchableOpacity
            style={[styles.button, styles.resumeButton]}
            onPress={handleResumeTimer}
          >
            <Text style={styles.buttonText}>Resume</Text>
          </TouchableOpacity>
        );

      default:
        return null;
    }
  };

  return (
    <View style={styles.container}>
      {/* Main timer control */}
      <View style={styles.mainControls}>{renderTimerControls()}</View>

      {/* Secondary controls */}
      <View style={styles.secondaryControls}>
        {timer?.status !== 'ended' && timer?.status !== 'idle' && (
          <TouchableOpacity
            style={[styles.secondaryButton, styles.resetButton]}
            onPress={handleResetTimer}
          >
            <Text style={styles.secondaryButtonText}>Reset</Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={[styles.secondaryButton, styles.endButton]}
          onPress={handleEndSession}
        >
          <Text style={styles.secondaryButtonText}>End Session</Text>
        </TouchableOpacity>
      </View>

      {/* Pending indicator */}
      {pendingCount > 0 && (
        <Text style={styles.syncingText}>Syncing ({pendingCount})...</Text>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 20,
    alignItems: 'center',
  },
  mainControls: {
    marginBottom: 16,
  },
  button: {
    paddingVertical: 16,
    paddingHorizontal: 48,
    borderRadius: 30,
    minWidth: 200,
    alignItems: 'center',
  },
  startButton: {
    backgroundColor: '#22C55E',
  },
  pauseButton: {
    backgroundColor: '#F59E0B',
  },
  resumeButton: {
    backgroundColor: '#22C55E',
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: 'bold',
  },
  secondaryControls: {
    flexDirection: 'row',
    gap: 12,
  },
  secondaryButton: {
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 20,
    borderWidth: 1,
  },
  resetButton: {
    borderColor: '#6B7280',
  },
  endButton: {
    borderColor: '#EF4444',
  },
  secondaryButtonText: {
    fontSize: 14,
    color: '#9CA3AF',
  },
  participantText: {
    color: '#9CA3AF',
    fontSize: 16,
    textAlign: 'center',
  },
  endedText: {
    color: '#EF4444',
    fontSize: 18,
    fontWeight: '600',
  },
  syncingText: {
    color: '#6B7280',
    fontSize: 12,
    marginTop: 12,
  },
});

export default SessionControls;
