// Participant List - Shows current session participants

import React from 'react';
import { View, Text, FlatList, StyleSheet } from 'react-native';
import { useParticipants } from '../state/SessionContext';
import { Participant } from '../types';
import { formatRelativeTime } from '../utils/time';

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#1F2937',
    borderRadius: 12,
    padding: 16,
    marginVertical: 8,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  headerText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '600',
  },
  countText: {
    color: '#9CA3AF',
    fontSize: 14,
  },
  list: {
    paddingBottom: 4,
  },
  participantItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
  },
  participantInfo: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 8,
  },
  participantName: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '500',
  },
  hostBadge: {
    backgroundColor: '#3B82F6',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    marginLeft: 8,
  },
  hostBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '600',
  },
  joinTime: {
    color: '#6B7280',
    fontSize: 12,
    marginLeft: 16,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '500',
  },
  separator: {
    height: 1,
    backgroundColor: '#374151',
  },
  emptyText: {
    color: '#6B7280',
    textAlign: 'center',
    paddingVertical: 20,
  },
  // Compact styles
  compactContainer: {
    paddingVertical: 8,
  },
  compactHeader: {
    color: '#9CA3AF',
    fontSize: 12,
    marginBottom: 8,
  },
  compactList: {
    gap: 8,
  },
  compactItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#374151',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    marginRight: 8,
  },
  compactName: {
    color: '#FFFFFF',
    fontSize: 14,
    maxWidth: 100,
  },
  activeDot: {
    backgroundColor: '#22C55E',
  },
  inactiveDot: {
    backgroundColor: '#6B7280',
  },
  activeText: {
    color: '#22C55E',
  },
  inactiveText: {
    color: '#6B7280',
  },
});

const Separator = () => <View style={styles.separator} />;

interface ParticipantListProps {
  compact?: boolean;
}

const ParticipantList: React.FC<ParticipantListProps> = ({
  compact = false,
}) => {
  const participants = useParticipants();

  // Sort participants: host first, then by join time
  const sortedParticipants = [...participants].sort((a, b) => {
    if (a.role === 'host') return -1;
    if (b.role === 'host') return 1;
    return a.joinedAt - b.joinedAt;
  });

  const activeCount = participants.filter(p => p.isActive).length;

  const renderParticipant = ({ item }: { item: Participant }) => {
    if (compact) {
      return (
        <View style={styles.compactItem}>
          <View
            style={[
              styles.statusDot,
              item.isActive ? styles.activeDot : styles.inactiveDot,
            ]}
          />
          <Text style={styles.compactName} numberOfLines={1}>
            {item.name}
          </Text>
          {item.role === 'host' && (
            <View style={styles.hostBadge}>
              <Text style={styles.hostBadgeText}>Host</Text>
            </View>
          )}
        </View>
      );
    }

    return (
      <View style={styles.participantItem}>
        <View style={styles.participantInfo}>
          <View style={styles.nameRow}>
            <View
              style={[
                styles.statusDot,
                item.isActive ? styles.activeDot : styles.inactiveDot,
              ]}
            />
            <Text style={styles.participantName}>{item.name}</Text>
            {item.role === 'host' && (
              <View style={styles.hostBadge}>
                <Text style={styles.hostBadgeText}>Host</Text>
              </View>
            )}
          </View>
          <Text style={styles.joinTime}>
            Joined {formatRelativeTime(item.joinedAt)}
          </Text>
        </View>
        <Text
          style={[
            styles.statusText,
            item.isActive ? styles.activeText : styles.inactiveText,
          ]}
        >
          {item.isActive ? 'Active' : 'Inactive'}
        </Text>
      </View>
    );
  };

  if (compact) {
    return (
      <View style={styles.compactContainer}>
        <Text style={styles.compactHeader}>
          {activeCount} participant{activeCount !== 1 ? 's' : ''}
        </Text>
        <FlatList
          data={sortedParticipants.filter(p => p.isActive)}
          renderItem={renderParticipant}
          keyExtractor={item => item.id}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.compactList}
        />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerText}>Participants</Text>
        <Text style={styles.countText}>
          {activeCount}/{participants.length} active
        </Text>
      </View>

      <FlatList
        data={sortedParticipants}
        renderItem={renderParticipant}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.list}
        ItemSeparatorComponent={Separator}
        ListEmptyComponent={
          <Text style={styles.emptyText}>No participants yet</Text>
        }
      />
    </View>
  );
};

export default ParticipantList;
