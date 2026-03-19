import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, spacing, radii, minTouchSize } from '../theme';

interface Props {
  observation: string;
  feelings: string | null;
  needs: string | null;
  onSave: (fields: { observation?: string; my_feelings?: string; my_needs?: string }) => Promise<void>;
  onCancel: () => void;
}

const EssenceEditor: React.FC<Props> = ({ observation, feelings, needs, onSave, onCancel }) => {
  const { t } = useTranslation();
  const [obs, setObs] = useState(observation);
  const [feel, setFeel] = useState(feelings || '');
  const [need, setNeed] = useState(needs || '');
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave({
        observation: obs,
        my_feelings: feel || undefined,
        my_needs: need || undefined,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>{t('transferPreview.adjustButton')}</Text>

      <View style={styles.field}>
        <Text style={styles.label}>{t('transferPreview.observation')}</Text>
        <TextInput
          style={styles.input}
          value={obs}
          onChangeText={setObs}
          multiline
          placeholderTextColor={colors.textPlaceholder}
          editable={!saving}
        />
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>{t('gfkEssence.myFeeling')}</Text>
        <TextInput
          style={styles.input}
          value={feel}
          onChangeText={setFeel}
          multiline
          placeholderTextColor={colors.textPlaceholder}
          editable={!saving}
        />
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>{t('gfkEssence.myNeed')}</Text>
        <TextInput
          style={styles.input}
          value={need}
          onChangeText={setNeed}
          multiline
          placeholderTextColor={colors.textPlaceholder}
          editable={!saving}
        />
      </View>

      <View style={styles.buttonRow}>
        <TouchableOpacity
          style={styles.cancelButton}
          onPress={onCancel}
          disabled={saving}
          accessibilityRole="button"
          accessibilityLabel={t('common.back')}
        >
          <Text style={styles.cancelButtonText}>{t('common.back')}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.saveButton, saving && styles.buttonDisabled]}
          onPress={handleSave}
          disabled={saving}
          accessibilityRole="button"
          accessibilityLabel={t('common.send')}
        >
          {saving ? (
            <ActivityIndicator color={colors.textInverse} size="small" />
          ) : (
            <Text style={styles.saveButtonText}>{t('common.send')}</Text>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
};

export default EssenceEditor;

const styles = StyleSheet.create({
  container: { gap: spacing.lg },
  title: { fontSize: 20, fontWeight: '600', color: colors.textPrimary },
  field: { gap: spacing.xs },
  label: { fontSize: 13, fontWeight: '600', color: colors.textSecondary, textTransform: 'uppercase', letterSpacing: 0.5 },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    fontSize: 16,
    color: colors.textPrimary,
    backgroundColor: colors.surface,
    minHeight: 60,
    textAlignVertical: 'top',
  },
  buttonRow: { flexDirection: 'row', gap: spacing.sm, paddingTop: spacing.sm },
  cancelButton: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.sm,
    paddingVertical: spacing.md,
    alignItems: 'center',
    minHeight: minTouchSize,
    justifyContent: 'center',
  },
  cancelButtonText: { color: colors.textSecondary, fontSize: 16, fontWeight: '600' },
  saveButton: {
    flex: 1,
    backgroundColor: colors.brand,
    borderRadius: radii.sm,
    paddingVertical: spacing.md,
    alignItems: 'center',
    minHeight: minTouchSize,
    justifyContent: 'center',
  },
  saveButtonText: { color: colors.textInverse, fontSize: 16, fontWeight: '600' },
  buttonDisabled: { opacity: 0.6 },
});
