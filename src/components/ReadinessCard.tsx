// ============================================================
// DER DRITTE – Readiness Card Component
// ============================================================
// Shows the readiness status and provides a toggle button
// for signaling readiness for the shared room.

import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { RoomStatus } from '../types';

interface ReadinessCardProps {
  roomStatus: RoomStatus | null;
  myReady: boolean;
  partnerReady: boolean;
  partnerJoined: boolean;
  loading: boolean;
  onToggleReady: () => void;
  onActivateShared: () => void;
}

export default function ReadinessCard({
  roomStatus,
  myReady,
  partnerReady,
  partnerJoined,
  loading,
  onToggleReady,
  onActivateShared,
}: ReadinessCardProps) {
  const { t } = useTranslation();

  // Don't show in shared_active, active, or closed states
  if (roomStatus === 'shared_active' || roomStatus === 'active' || roomStatus === 'closed') {
    return null;
  }

  const getStatusText = (): string => {
    if (!partnerJoined) return t('readiness.waitingForPartner');
    if (roomStatus === 'ready_phase') return t('readiness.bothReady');
    if (myReady && !partnerReady) return t('readiness.waitingForPartnerReady');
    if (!myReady && partnerReady) return t('readiness.partnerIsReady');
    return t('readiness.privatePhaseActive');
  };

  const getStatusColor = (): string => {
    if (roomStatus === 'ready_phase') return '#34C759';
    if (myReady || partnerReady) return '#FF9500';
    if (partnerJoined) return '#007AFF';
    return '#8E8E93';
  };

  return (
    <View style={styles.card}>
      <View style={styles.statusRow}>
        <View style={[styles.statusDot, { backgroundColor: getStatusColor() }]} />
        <Text style={styles.statusText}>{getStatusText()}</Text>
      </View>

      {roomStatus === 'ready_phase' ? (
        <TouchableOpacity style={[styles.button, styles.activateButton]} onPress={onActivateShared} disabled={loading}>
          {loading ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Text style={styles.activateButtonText}>{t('readiness.openSharedRoom')}</Text>
          )}
        </TouchableOpacity>
      ) : partnerJoined ? (
        <TouchableOpacity
          style={[styles.button, myReady ? styles.retractButton : styles.readyButton]}
          onPress={onToggleReady}
          disabled={loading || roomStatus === 'paused'}
        >
          {loading ? (
            <ActivityIndicator size="small" color={myReady ? '#FF3B30' : '#FFFFFF'} />
          ) : (
            <Text style={myReady ? styles.retractButtonText : styles.readyButtonText}>
              {myReady ? t('readiness.retractReady') : t('readiness.readyForShared')}
            </Text>
          )}
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#F2F2F7',
    borderRadius: 12,
    padding: 14,
    marginHorizontal: 16,
    marginVertical: 8,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  statusDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: 8,
  },
  statusText: {
    fontSize: 14,
    color: '#3C3C43',
    flex: 1,
  },
  button: {
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  readyButton: {
    backgroundColor: '#007AFF',
  },
  readyButtonText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 16,
  },
  retractButton: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#FF3B30',
  },
  retractButtonText: {
    color: '#FF3B30',
    fontWeight: '600',
    fontSize: 16,
  },
  activateButton: {
    backgroundColor: '#34C759',
  },
  activateButtonText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 16,
  },
});
