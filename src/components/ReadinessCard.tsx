// ============================================================
// DER DRITTE – Readiness Card Component
// ============================================================
// Shows the readiness status and provides a toggle button
// for signaling readiness for the shared room.

import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, spacing, typo, radii, shadows, minTouchSize } from '../theme';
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
    if (roomStatus === 'ready_phase') return colors.statusReady;
    if (myReady || partnerReady) return colors.statusWaiting;
    if (partnerJoined) return colors.statusPrivate;
    return colors.textTertiary;
  };

  return (
    <View style={styles.card}>
      <View style={styles.statusRow}>
        <View style={[styles.statusDot, { backgroundColor: getStatusColor() }]} />
        <Text style={styles.statusText}>{getStatusText()}</Text>
      </View>

      {roomStatus === 'ready_phase' ? (
        <TouchableOpacity
          style={[styles.button, styles.activateButton]}
          onPress={onActivateShared}
          disabled={loading}
          accessibilityRole="button"
          accessibilityLabel={t('readiness.openSharedRoom')}
        >
          {loading ? (
            <ActivityIndicator size="small" color={colors.textInverse} />
          ) : (
            <Text style={styles.activateButtonText}>{t('readiness.openSharedRoom')}</Text>
          )}
        </TouchableOpacity>
      ) : partnerJoined ? (
        <TouchableOpacity
          style={[styles.button, myReady ? styles.retractButton : styles.readyButton]}
          onPress={onToggleReady}
          disabled={loading || roomStatus === 'paused'}
          accessibilityRole="button"
          accessibilityHint={myReady ? t('readiness.retractReady') : t('readiness.readyForShared')}
          accessibilityLabel={myReady ? 'Retract ready status' : 'Mark as ready'}
        >
          {loading ? (
            <ActivityIndicator size="small" color={myReady ? colors.error : colors.textInverse} />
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
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.md,
    padding: spacing.lg,
    marginHorizontal: spacing.lg,
    marginVertical: spacing.sm,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  statusDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: spacing.sm,
  },
  statusText: {
    ...typo.small,
    flex: 1,
  },
  button: {
    paddingVertical: spacing.md,
    borderRadius: radii.sm,
    alignItems: 'center',
    minHeight: minTouchSize,
    justifyContent: 'center',
  },
  readyButton: {
    backgroundColor: colors.brand,
  },
  readyButtonText: {
    ...typo.button,
    color: colors.textInverse,
  },
  retractButton: {
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderColor: colors.error,
  },
  retractButtonText: {
    ...typo.button,
    color: colors.error,
  },
  activateButton: {
    backgroundColor: colors.statusReady,
  },
  activateButtonText: {
    ...typo.button,
    color: colors.textInverse,
  },
});
