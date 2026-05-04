import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { type RelationshipType } from '../types';
import { colors, spacing, radii, minTouchSize } from '../theme';

interface Props {
  value: RelationshipType | null;
  onChange: (type: RelationshipType) => void;
}

const TYPES: RelationshipType[] = ['cofounder', 'partner', 'work', 'family', 'friends'];

const RelationshipTypePicker: React.FC<Props> = ({ value, onChange }) => {
  const { t } = useTranslation();

  const getLabel = (type: RelationshipType): string => {
    switch (type) {
      case 'cofounder':
        return t('relationshipPicker.cofounder');
      case 'work':
        return t('relationshipPicker.work');
      case 'friends':
        return t('relationshipPicker.friends');
      case 'partner':
        return t('relationshipPicker.partner');
      case 'family':
        return t('relationshipPicker.family');
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>{t('relationshipPicker.title')}</Text>
      <View style={styles.grid}>
        {TYPES.map((type) => {
          const selected = value === type;
          const primary = type === 'cofounder';
          return (
            <TouchableOpacity
              key={type}
              style={[styles.chip, primary && styles.primaryChip, selected && styles.chipSelected]}
              onPress={() => onChange(type)}
              accessibilityRole="button"
              accessibilityLabel={getLabel(type)}
              accessibilityState={{ selected }}
            >
              <Text style={[styles.chipText, primary && styles.primaryText, selected && styles.chipTextSelected]}>{getLabel(type)}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
};

export default RelationshipTypePicker;

const styles = StyleSheet.create({
  container: { gap: spacing.md },
  title: { fontSize: 15, fontWeight: '600', color: colors.textPrimary },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    width: '48%',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    paddingVertical: 14,
    paddingHorizontal: 14,
    backgroundColor: colors.surface,
    alignItems: 'center',
    minHeight: minTouchSize,
    justifyContent: 'center',
  },
  primaryChip: {
    width: '100%',
    alignItems: 'flex-start',
    paddingVertical: 16,
  },
  chipSelected: {
    borderColor: colors.brand,
    backgroundColor: colors.brandLight,
  },
  primaryText: { fontSize: 16, fontWeight: '700', textAlign: 'left' },
  chipText: { color: colors.textPrimary, fontSize: 15, fontWeight: '500', textAlign: 'center' },
  chipTextSelected: { color: colors.brandDark, fontWeight: '700' },
});
