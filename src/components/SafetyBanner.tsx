import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Linking,
  Alert,
} from 'react-native';
import { useTranslation } from 'react-i18next';

interface SafetyBannerProps {
  onDismiss: () => void;
}

const SafetyBanner: React.FC<SafetyBannerProps> = ({ onDismiss }) => {
  const { t } = useTranslation();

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
    await callNumber(t('safety.hotlineNumber'));
  };

  const handleCallViolenceHotline = async () => {
    await callNumber(t('safety.violenceNumber'));
  };

  return (
    <View style={styles.container}>
      <View style={styles.content}>
        <TouchableOpacity style={styles.hotlineButton} onPress={handleCallHotline}>
          <Text style={styles.hotlineText}>{t('safety.callHotline')}</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.hotlineButton} onPress={handleCallViolenceHotline}>
          <Text style={styles.hotlineText}>{t('safety.violenceHotline')}</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.dismissButton} onPress={onDismiss}>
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
