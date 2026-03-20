import React, { useEffect, useState } from 'react';
import { Animated, Text, View, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { getDateLocale } from '../i18n';
import { colors, spacing } from '../theme';

interface Props {
  createdAt: string;
  isMediator: boolean;
  children: React.ReactNode;
}

const AsyncMessageWrapper: React.FC<Props> = ({ createdAt, isMediator, children }) => {
  const { t } = useTranslation();
  const [opacity] = useState(() => new Animated.Value(isMediator ? 0 : 1));
  const [showContent, setShowContent] = useState(!isMediator);
  const [showThinking, setShowThinking] = useState(isMediator);
  const [now, setNow] = useState(() => Date.now());

  const formatRelativeTime = (dateString: string): string => {
    const then = new Date(dateString).getTime();
    const diff = now - then;
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);

    if (minutes < 1) return t('async.lessThanMinute');
    if (minutes < 60) return t('async.minutesShort', { count: minutes });
    if (hours < 24) return t('async.hoursShort', { count: hours });

    const date = new Date(dateString);
    return date.toLocaleString(getDateLocale(), { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  };

  useEffect(() => {
    const refreshTimer = setInterval(() => {
      setNow(Date.now());
    }, 60000);

    return () => clearInterval(refreshTimer);
  }, []);

  useEffect(() => {
    if (!isMediator) return;

    // Artificial delay for mediator messages (2-4s)
    const delay = 2000 + Math.random() * 2000;
    const timer = setTimeout(() => {
      setShowThinking(false);
      setShowContent(true);
      Animated.timing(opacity, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }).start();
    }, delay);

    return () => clearTimeout(timer);
  }, [isMediator, opacity]);

  return (
    <View style={styles.container}>
      {showThinking && (
        <View style={styles.thinkingContainer}>
          <Text style={styles.thinkingText}>{t('async.mediatorThinking')}</Text>
        </View>
      )}
      {showContent && <Animated.View style={{ opacity }}>{children}</Animated.View>}
      <Text style={styles.timestamp}>{formatRelativeTime(createdAt)}</Text>
    </View>
  );
};

export default AsyncMessageWrapper;

const styles = StyleSheet.create({
  container: { gap: spacing.xxs },
  thinkingContainer: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  thinkingText: { fontSize: 13, color: colors.textTertiary, fontStyle: 'italic' },
  timestamp: { fontSize: 11, color: colors.textTertiary, paddingHorizontal: spacing.md },
});
