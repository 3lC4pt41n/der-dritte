// ============================================================
// DR S4: Process Contract Modal
// ============================================================
// Bottom-sheet modal shown when entering the shared room.
// Displays the process rules and requires confirmation before
// shared mediation can begin. Both participants must confirm.
// ============================================================

import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Modal, ActivityIndicator, ScrollView } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, spacing } from '../theme';
import { getProcessContract, confirmProcessContract, type ProcessContractResponse } from '../services/mediation';

interface ProcessContractModalProps {
  visible: boolean;
  roomId: string;
  threadId: string;
  language: string;
  participantRole?: 'participant_a' | 'participant_b';
  onConfirmed: () => void;
  onClose: () => void;
}

const ProcessContractModal: React.FC<ProcessContractModalProps> = ({
  visible,
  roomId,
  threadId,
  language,
  participantRole,
  onConfirmed,
  onClose,
}) => {
  const { t, i18n } = useTranslation();
  const [loading, setLoading] = useState(true);
  const [confirming, setConfirming] = useState(false);
  const [rules, setRules] = useState<string[]>([]);
  const [confirmedA, setConfirmedA] = useState(false);
  const [confirmedB, setConfirmedB] = useState(false);
  const [myRole, setMyRole] = useState<'participant_a' | 'participant_b' | null>(participantRole ?? null);
  const [error, setError] = useState<string | null>(null);

  const loadContract = useCallback(
    async (skipLoadingState = false) => {
      if (!skipLoadingState) {
        setLoading(true);
      }
      setError(null);
      try {
        const response: ProcessContractResponse = await getProcessContract({
          roomId,
          threadId,
          language,
        });

        if (response.my_role) {
          setMyRole(response.my_role);
        }

        if (response.contract) {
          setRules(response.contract.rules);
          setConfirmedA(response.contract.confirmed_a);
          setConfirmedB(response.contract.confirmed_b);

          // If both already confirmed, auto-close
          if (response.contract.confirmed_a && response.contract.confirmed_b) {
            onConfirmed();
          }
        }
      } catch (err) {
        console.error('DR S4: Failed to load process contract:', err);
        setError(t('processContract.loadError'));
      } finally {
        if (!skipLoadingState) {
          setLoading(false);
        }
      }
    },
    [roomId, threadId, language, onConfirmed, t],
  );

  useEffect(() => {
    if (visible) {
      loadContract();
    }
  }, [visible, loadContract]);

  // Poll for contract updates when waiting for partner
  useEffect(() => {
    const myConfirmed = myRole ? (myRole === 'participant_a' ? confirmedA : confirmedB) : false;
    const partnerConfirmed = myRole ? (myRole === 'participant_a' ? confirmedB : confirmedA) : false;
    const waitingForPartner = myConfirmed && !partnerConfirmed;

    if (!waitingForPartner || !visible) {
      return;
    }

    const pollInterval = setInterval(() => {
      loadContract(true); // skipLoadingState = true to avoid flashing loader
    }, 3000);

    return () => clearInterval(pollInterval);
  }, [visible, confirmedA, confirmedB, myRole, loadContract]);

  const handleConfirm = async () => {
    setConfirming(true);
    setError(null);
    try {
      const response = await confirmProcessContract({
        roomId,
        threadId,
        language,
      });

      if (response.my_role) {
        setMyRole(response.my_role);
      }

      if (response.both_confirmed) {
        onConfirmed();
      } else if (response.contract) {
        setConfirmedA(response.contract.confirmed_a);
        setConfirmedB(response.contract.confirmed_b);
      }
    } catch (err) {
      console.error('DR S4: Failed to confirm process contract:', err);
      setError(t('processContract.confirmError'));
    } finally {
      setConfirming(false);
    }
  };

  // Determine which confirmation is "mine" based on my role
  const myConfirmed = myRole ? (myRole === 'participant_a' ? confirmedA : confirmedB) : false;
  const partnerConfirmed = myRole ? (myRole === 'participant_a' ? confirmedB : confirmedA) : false;
  const waitingForPartner = myConfirmed && !partnerConfirmed;
  const retryLabel = (() => {
    const translated = t('common.retry');
    if (translated !== 'common.retry') {
      return translated;
    }

    return i18n.language.toLowerCase().startsWith('de') ? 'Erneut versuchen' : 'Try again';
  })();

  return (
    <Modal visible={visible} animationType="slide" transparent={true} onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.modal}>
          <Text style={styles.title}>{t('processContract.title')}</Text>
          <Text style={styles.description}>{t('processContract.description')}</Text>

          {loading ? (
            <ActivityIndicator style={styles.loader} color={colors.brand} />
          ) : error ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{error}</Text>
              <TouchableOpacity style={styles.retryButton} onPress={() => loadContract()} activeOpacity={0.7}>
                <Text style={styles.retryText}>{retryLabel}</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <>
              {/* Rules List */}
              <ScrollView style={styles.rulesContainer} showsVerticalScrollIndicator={false}>
                {rules.map((rule, index) => (
                  <View key={index} style={styles.ruleRow}>
                    <Text style={styles.ruleBullet}>•</Text>
                    <Text style={styles.ruleText}>{rule}</Text>
                  </View>
                ))}
              </ScrollView>

              {/* Status */}
              {waitingForPartner && (
                <View style={styles.waitingBox}>
                  <ActivityIndicator size="small" color={colors.brand} style={styles.waitingSpinner} />
                  <Text style={styles.waitingText}>{t('processContract.waitingForPartner')}</Text>
                </View>
              )}

              {/* Actions */}
              <View style={styles.actions}>
                <TouchableOpacity style={styles.cancelButton} onPress={onClose} activeOpacity={0.7}>
                  <Text style={styles.cancelText}>{t('processContract.notReady')}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  testID="process-contract-confirm"
                  style={[styles.confirmButton, myConfirmed && styles.confirmButtonDisabled]}
                  onPress={handleConfirm}
                  disabled={confirming || myConfirmed}
                  activeOpacity={0.7}
                >
                  {confirming ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <Text style={styles.confirmText}>{myConfirmed ? t('processContract.confirmed') : t('processContract.confirm')}</Text>
                  )}
                </TouchableOpacity>
              </View>
            </>
          )}
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modal: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 24,
    paddingBottom: 40,
    maxHeight: '85%',
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 8,
  },
  description: {
    fontSize: 14,
    color: colors.textSecondary,
    lineHeight: 20,
    marginBottom: spacing.xl,
  },
  loader: {
    marginVertical: 40,
  },
  errorBox: {
    backgroundColor: colors.errorLight,
    borderRadius: 8,
    padding: 16,
    alignItems: 'center',
    marginVertical: spacing.xl,
  },
  errorText: {
    fontSize: 14,
    color: colors.error,
    textAlign: 'center',
    marginBottom: 12,
  },
  retryButton: {
    paddingVertical: 8,
    paddingHorizontal: 20,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: colors.error,
  },
  retryText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.error,
  },
  rulesContainer: {
    maxHeight: 280,
    marginBottom: spacing.xl,
  },
  ruleRow: {
    flexDirection: 'row',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.surfaceMuted,
  },
  ruleBullet: {
    fontSize: 16,
    color: colors.brand,
    marginRight: 12,
    marginTop: 1,
  },
  ruleText: {
    flex: 1,
    fontSize: 15,
    color: colors.textPrimary,
    lineHeight: 22,
  },
  waitingBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.brandLight,
    borderRadius: 8,
    padding: 14,
    marginBottom: spacing.xl,
  },
  waitingSpinner: {
    marginRight: 10,
  },
  waitingText: {
    flex: 1,
    fontSize: 14,
    color: colors.brandDark,
    lineHeight: 20,
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
  },
  cancelButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    minHeight: 44,
    justifyContent: 'center',
  },
  cancelText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  confirmButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 8,
    backgroundColor: colors.brand,
    alignItems: 'center',
    minHeight: 44,
    justifyContent: 'center',
  },
  confirmButtonDisabled: {
    backgroundColor: colors.brandMuted,
  },
  confirmText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
});

export default ProcessContractModal;
