import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Linking, Alert } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, spacing, typo, radii, minTouchSize } from '../theme';
import { getSafetyContacts } from '../lib/safetyContacts';

interface SafetyBannerProps {
  onDismiss: () => void;
}

const SafetyBanner: React.FC<SafetyBannerProps> = ({ onDismiss }) => {
  const { t, i18n } = useTranslation();
  const contacts = getSafetyContacts(i18n.language);

  const callNumber = async (number: string) => {
    const url = `tel:${number}`;
    const canCall = await Linking.canOpenURL(url);
    if (!canCall) {
      Alert.alert(t('common.error'), t('safety.callError'));
      return;
    }
    await Linking.openURL(url);
  };

  const handleCallHotline = async () => {
    await callNumber(contacts.crisis.dialNumber);
  };

  const handleCallViolenceHotline = async () => {
    await callNumber(contacts.violence.dialNumber);
  };

  return (
    <View style={styles.container}>
      <View style={styles.content}>
        <Text style={styles.header}>{t('safety.needHelp')}</Text>

        <TouchableOpacity
          testID="safety-crisis-hotline-button"
          style={styles.hotlineButton}
          onPress={handleCallHotline}
          accessibilityRole="button"
          accessibilityLabel={`${contacts.crisis.label}: ${contacts.crisis.displayNumber}`}
          accessibilityHint={t('safety.callHelp')}
        >
          <Text style={styles.hotlineText}>{`${contacts.crisis.label}\n${contacts.crisis.displayNumber}`}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          testID="safety-violence-hotline-button"
          style={styles.hotlineButton}
          onPress={handleCallViolenceHotline}
          accessibilityRole="button"
          accessibilityLabel={`${contacts.violence.label}: ${contacts.violence.displayNumber}`}
          accessibilityHint={t('safety.callHelp')}
        >
          <Text style={styles.hotlineText}>{`${contacts.violence.label}\n${contacts.violence.displayNumber}`}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          testID="safety-dismiss-button"
          style={styles.dismissButton}
          onPress={onDismiss}
          accessibilityRole="button"
          accessibilityLabel={t('safety.understood')}
          accessibilityHint={t('safety.dismissHint')}
        >
          <Text style={styles.dismissText}>{t('safety.understood')}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.safetyLight,
    borderWidth: 1,
    borderColor: colors.safetyBorder,
    borderRadius: radii.sm,
    marginHorizontal: spacing.md,
    marginVertical: spacing.sm,
    padding: spacing.lg,
  },
  content: {
    gap: spacing.md,
  },
  header: {
    ...typo.bodyMedium,
    marginBottom: spacing.sm,
    fontWeight: '600',
  },
  hotlineButton: {
    backgroundColor: colors.safety,
    borderRadius: radii.sm,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
    minHeight: minTouchSize,
    justifyContent: 'center',
  },
  hotlineText: {
    ...typo.buttonSmall,
    color: colors.textInverse,
  },
  dismissButton: {
    alignItems: 'center',
    paddingVertical: spacing.sm,
    minHeight: minTouchSize,
    justifyContent: 'center',
  },
  dismissText: {
    ...typo.caption,
    color: colors.textTertiary,
  },
});

export default SafetyBanner;
