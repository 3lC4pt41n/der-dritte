import React, { useEffect, useState } from 'react';
import { Animated, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { type MediationMode } from '../types';
import { colors, spacing } from '../theme';

interface Props {
  effectiveMode: MediationMode | null;
}

const PrivateRoomStatus: React.FC<Props> = ({ effectiveMode }) => {
  const { t } = useTranslation();
  const [opacity] = useState(() => new Animated.Value(0));

  const getText = (): string | null => {
    switch (effectiveMode) {
      case 'PRIVATE_INTAKE':
        return null;
      case 'PRIVATE_CLARIFY':
        return t('privateRoomStatus.deepProcess');
      case 'PRIVATE_PREPARE_SHARED':
        return t('privateRoomStatus.prepareShared');
      default:
        return null;
    }
  };

  const text = getText();

  useEffect(() => {
    Animated.timing(opacity, {
      toValue: text ? 1 : 0,
      duration: 300,
      useNativeDriver: true,
    }).start();
  }, [text, opacity]);

  if (!text) return null;

  return (
    <Animated.View style={[styles.container, { opacity }]}>
      <Animated.Text style={styles.text}>{text}</Animated.Text>
    </Animated.View>
  );
};

export default PrivateRoomStatus;

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  text: {
    fontSize: 13,
    color: colors.textTertiary,
    textAlign: 'center',
    lineHeight: 18,
    fontWeight: '500',
  },
});
