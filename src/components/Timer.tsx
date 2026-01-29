// Timer Component - Displays synchronized countdown timer

import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, StyleSheet, Animated } from 'react-native';
import { useTimer } from '../state/SessionContext';
import { formatDuration, getElapsedFromTimestamp } from '../utils/time';
import { TIMER_CONFIG } from '../types/config';

interface TimerProps {
  size?: 'small' | 'medium' | 'large';
}

const Timer: React.FC<TimerProps> = ({ size = 'large' }) => {
  const timer = useTimer();
  const [displayTime, setDisplayTime] = useState('00:00');
  const [progress, setProgress] = useState(1);
  const pulseAnim = useState(new Animated.Value(1))[0];

  // Calculate and update display time
  const updateDisplay = useCallback(() => {
    if (!timer) {
      setDisplayTime('00:00');
      setProgress(1);
      return;
    }

    const elapsed = getElapsedFromTimestamp(timer.startedAt, timer.elapsed);
    const remaining = Math.max(0, timer.totalDuration - elapsed);

    setDisplayTime(formatDuration(remaining));
    setProgress(remaining / timer.totalDuration);

    // Check if timer completed
    if (remaining <= 0 && timer.status === 'active') {
      // Timer completed - could trigger notification here
    }
  }, [timer]);

  // Update timer display every second when active
  useEffect(() => {
    updateDisplay();

    if (timer?.status === 'active') {
      const interval = setInterval(
        updateDisplay,
        TIMER_CONFIG.UPDATE_INTERVAL_MS,
      );
      return () => clearInterval(interval);
    }
  }, [timer, updateDisplay]);

  // Pulse animation when active
  useEffect(() => {
    if (timer?.status === 'active') {
      const pulse = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.05,
            duration: 1000,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 1000,
            useNativeDriver: true,
          }),
        ]),
      );
      pulse.start();
      return () => pulse.stop();
    } else {
      pulseAnim.setValue(1);
    }
  }, [timer?.status, pulseAnim]);

  // Determine colors based on status
  const getStatusColor = () => {
    switch (timer?.status) {
      case 'active':
        return '#22C55E'; // Green
      case 'paused':
        return '#F59E0B'; // Amber
      case 'ended':
        return '#EF4444'; // Red
      default:
        return '#6B7280'; // Gray
    }
  };

  const getSizeStyles = () => {
    switch (size) {
      case 'small':
        return { fontSize: 32, containerSize: 120 };
      case 'medium':
        return { fontSize: 48, containerSize: 180 };
      case 'large':
      default:
        return { fontSize: 72, containerSize: 280 };
    }
  };

  const sizeStyles = getSizeStyles();
  const statusColor = getStatusColor();

  return (
    <Animated.View
      style={[
        styles.container,
        {
          width: sizeStyles.containerSize,
          height: sizeStyles.containerSize,
          borderColor: statusColor,
          transform: [{ scale: pulseAnim }],
        },
      ]}
    >
      {/* Progress ring background */}
      <View
        style={[
          styles.progressRing,
          {
            width: sizeStyles.containerSize - 16,
            height: sizeStyles.containerSize - 16,
            borderColor: `${statusColor}20`,
          },
        ]}
      />

      {/* Progress indicator */}
      <View
        style={[
          styles.progressIndicator,
          {
            width: sizeStyles.containerSize - 16,
            height: sizeStyles.containerSize - 16,
            borderColor: statusColor,
          },
          styles.transparentBorders,
          {
            transform: [{ rotate: `${(1 - progress) * 360}deg` }],
          },
        ]}
      />

      {/* Timer display */}
      <Text
        style={[
          styles.timerText,
          {
            fontSize: sizeStyles.fontSize,
            color: statusColor,
          },
        ]}
      >
        {displayTime}
      </Text>

      {/* Status label */}
      <Text style={[styles.statusText, { color: statusColor }]}>
        {timer?.status?.toUpperCase() || 'IDLE'}
      </Text>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    borderRadius: 999,
    borderWidth: 4,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#1F2937',
  },
  progressRing: {
    position: 'absolute',
    borderRadius: 999,
    borderWidth: 8,
  },
  progressIndicator: {
    position: 'absolute',
    borderRadius: 999,
    borderWidth: 8,
  },
  timerText: {
    fontWeight: 'bold',
    fontVariant: ['tabular-nums'],
  },
  statusText: {
    fontSize: 14,
    fontWeight: '600',
    marginTop: 8,
    letterSpacing: 2,
  },
  transparentBorders: {
    borderTopColor: 'transparent',
    borderRightColor: 'transparent',
  },
});

export default Timer;
