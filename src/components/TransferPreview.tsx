import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, Modal } from 'react-native';
import { useTranslation } from 'react-i18next';
import { type EssenceCard } from '../types';
import { colors, spacing, radii, shadows, minTouchSize } from '../theme';
import EssenceEditor from './EssenceEditor';

interface Props {
  essenceCard: EssenceCard | null;
  visible: boolean;
  isAsync?: boolean;
  onContinue: () => void;
  onUpdateEssence: (fields: { observation?: string; my_feelings?: string; my_needs?: string }) => Promise<void>;
}

const TransferPreview: React.FC<Props> = ({ essenceCard, visible, isAsync, onContinue, onUpdateEssence }) => {
  const { t } = useTranslation();
  const [editing, setEditing] = useState(false);

  if (!essenceCard) return null;

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" statusBarTranslucent>
      <View style={styles.container}>
        <ScrollView contentContainerStyle={styles.scrollContent}>
          {!editing ? (
            <>
              <Text style={styles.title}>{t('transferPreview.title')}</Text>

              <View style={styles.section}>
                <Text style={styles.sectionLabel}>{t('transferPreview.observation')}</Text>
                <Text style={styles.sectionText}>{essenceCard.observation || '—'}</Text>
              </View>

              <View style={styles.section}>
                <Text style={styles.sectionLabel}>{t('transferPreview.feelingsNeeds')}</Text>
                {essenceCard.my_feelings && <Text style={styles.sectionText}>{essenceCard.my_feelings}</Text>}
                {essenceCard.my_needs && <Text style={styles.sectionText}>{essenceCard.my_needs}</Text>}
              </View>

              <View style={styles.divider} />

              <View style={styles.privateSection}>
                <Text style={styles.privateSectionTitle}>{t('transferPreview.privateSection')}</Text>
                <Text style={styles.privateSectionBody}>{t('transferPreview.privateSectionBody')}</Text>
              </View>

              <View style={styles.divider} />

              {isAsync && (
                <Text style={styles.asyncHint}>{t('transferPreview.waitingForOther')}</Text>
              )}

              <View style={styles.buttonRow}>
                <TouchableOpacity
                  style={styles.secondaryButton}
                  onPress={() => setEditing(true)}
                  accessibilityRole="button"
                  accessibilityLabel={t('transferPreview.adjustButton')}
                >
                  <Text style={styles.secondaryButtonText}>{t('transferPreview.adjustButton')}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.primaryButton}
                  onPress={onContinue}
                  accessibilityRole="button"
                  accessibilityLabel={t('transferPreview.continueButton')}
                >
                  <Text style={styles.primaryButtonText}>{t('transferPreview.continueButton')}</Text>
                </TouchableOpacity>
              </View>
            </>
          ) : (
            <EssenceEditor
              observation={essenceCard.observation}
              feelings={essenceCard.my_feelings}
              needs={essenceCard.my_needs}
              onSave={async (fields) => {
                await onUpdateEssence(fields);
                setEditing(false);
              }}
              onCancel={() => setEditing(false)}
            />
          )}
        </ScrollView>
      </View>
    </Modal>
  );
};

export default TransferPreview;

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  scrollContent: { padding: spacing.xl, paddingTop: spacing['3xl'], gap: spacing.xl },
  title: { fontSize: 22, fontWeight: '600', color: colors.textPrimary },
  section: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.sm,
    ...shadows.sm,
  },
  sectionLabel: { fontSize: 14, fontWeight: '600', color: colors.textSecondary },
  sectionText: { fontSize: 16, color: colors.textPrimary, lineHeight: 22 },
  divider: { height: 1, backgroundColor: colors.divider },
  privateSection: { gap: spacing.xs },
  privateSectionTitle: { fontSize: 15, fontWeight: '600', color: colors.textSecondary },
  privateSectionBody: { fontSize: 14, color: colors.textTertiary, lineHeight: 20 },
  buttonRow: { flexDirection: 'row', gap: spacing.sm, paddingTop: spacing.md },
  secondaryButton: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.brand,
    borderRadius: radii.sm,
    paddingVertical: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: minTouchSize,
    backgroundColor: colors.surface,
  },
  secondaryButtonText: { color: colors.brand, fontSize: 16, fontWeight: '600' },
  primaryButton: {
    flex: 1,
    backgroundColor: colors.brand,
    borderRadius: radii.sm,
    paddingVertical: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: minTouchSize,
  },
  primaryButtonText: { color: colors.textInverse, fontSize: 16, fontWeight: '600' },
  asyncHint: { fontSize: 13, color: colors.textTertiary, textAlign: 'center', fontStyle: 'italic', lineHeight: 18 },
});
