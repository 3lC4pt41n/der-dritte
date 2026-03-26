import React from 'react';
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useTranslation } from 'react-i18next';

interface ConfirmActionModalProps {
  confirmLabel: string;
  description: string;
  onClose: () => void;
  onConfirm: () => void;
  testIDPrefix: string;
  title: string;
  visible: boolean;
}

const ConfirmActionModal: React.FC<ConfirmActionModalProps> = ({
  confirmLabel,
  description,
  onClose,
  onConfirm,
  testIDPrefix,
  title,
  visible,
}) => {
  const { t } = useTranslation();

  return (
    <Modal visible={visible} animationType="fade" transparent={true} onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.card}>
          <Text testID={`${testIDPrefix}-title`} style={styles.title}>
            {title}
          </Text>
          <Text style={styles.description}>{description}</Text>
          <View style={styles.actions}>
            <TouchableOpacity
              testID={`${testIDPrefix}-cancel-button`}
              style={styles.cancelButton}
              onPress={onClose}
              activeOpacity={0.7}
            >
              <Text style={styles.cancelText}>{t('common.cancel')}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              testID={`${testIDPrefix}-confirm-button`}
              style={styles.confirmButton}
              onPress={onConfirm}
              activeOpacity={0.7}
            >
              <Text style={styles.confirmText}>{confirmLabel}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 24,
    gap: 14,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: '#2D2D2D',
  },
  description: {
    fontSize: 14,
    lineHeight: 20,
    color: '#6B6B6B',
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 12,
    marginTop: 6,
  },
  cancelButton: {
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 14,
  },
  cancelText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#8B8B8B',
  },
  confirmButton: {
    minHeight: 44,
    borderRadius: 8,
    backgroundColor: '#C85A54',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  confirmText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
  },
});

export default ConfirmActionModal;
