import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Linking, Alert } from 'react-native';
import { useTranslation } from 'react-i18next';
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
        <TouchableOpacity
          testID="safety-crisis-hotline-button"
          style={styles.hotlineButton}
          onPress={handleCallHotline}
          accessibilityRole="button"
          accessibilityLabel={`${contacts.crisis.label}: ${contacts.crisis.displayNumber}`}
        >
          <Text style={styles.hotlineText}>{`${contacts.crisis.label}\n${contacts.crisis.displayNumber}`}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          testID="safety-violence-hotline-button"
          style={styles.hotlineButton}
          onPress={handleCallViolenceHotline}
          accessibilityRole="button"
          accessibilityLabel={`${contacts.violence.label}: ${contacts.violence.displayNumber}`}
        >
          <Text style={styles.hotlineText}>{`${contacts.violence.label}\n${contacts.violence.displayNumber}`}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          testID="safety-dismiss-button"
          style={styles.dismissButton}
          onPress={onDismiss}
          accessibilityRole="button"
          accessibilityLabel={t('safety.understood')}
        >
          <Text style={styles.dismissText}>{t('safety.understood')}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#FEF3F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 8,
    marginHorizontal: 12,
    marginVertical: 8,
    padding: 16,
  },
  content: {
    gap: 12,
  },
  hotlineButton: {
    backgroundColor: '#DC2626',
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  hotlineText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  dismissButton: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  dismissText: {
    fontSize: 13,
    color: '#666',
  },
});

export default SafetyBanner;
