// ============================================================
// DER DRITTE – Onboarding Screen
// Shown once after first registration. 3 steps explaining the app.
// ============================================================

import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, FlatList, Pressable, useWindowDimensions, Platform, type ListRenderItem } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, minTouchSize } from '../theme';
import { track } from '../lib/analytics';

interface OnboardingStep {
  key: string;
  icon: string;
  titleKey: string;
  descKey: string;
}

const STEPS: OnboardingStep[] = [
  { key: '1', icon: '1', titleKey: 'onboarding.step1Title', descKey: 'onboarding.step1Desc' },
  { key: '2', icon: '2', titleKey: 'onboarding.step2Title', descKey: 'onboarding.step2Desc' },
  { key: '3', icon: '3', titleKey: 'onboarding.step3Title', descKey: 'onboarding.step3Desc' },
];

interface Props {
  onComplete: () => void;
}

export default function OnboardingScreen({ onComplete }: Props) {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const flatListRef = useRef<FlatList>(null);
  const [currentIndex, setCurrentIndex] = useState(0);

  const isLast = currentIndex === STEPS.length - 1;

  useEffect(() => {
    track('onboarding_started');
  }, []);

  const handleNext = () => {
    if (isLast) {
      onComplete();
    } else {
      const nextIndex = currentIndex + 1;
      setCurrentIndex(nextIndex);

      if (Platform.OS !== 'web') {
        flatListRef.current?.scrollToOffset({ offset: nextIndex * width, animated: true });
      }
    }
  };

  const renderSlide = (item: OnboardingStep, slideWidth?: number) => (
    <View style={[styles.slide, { width: slideWidth ?? width }]}>
      <View style={styles.iconContainer}>
        <Text style={styles.icon}>{item.icon}</Text>
      </View>
      <Text style={styles.title}>{t(item.titleKey)}</Text>
      <Text style={styles.description}>{t(item.descKey)}</Text>
    </View>
  );

  const renderItem: ListRenderItem<OnboardingStep> = ({ item }) => renderSlide(item, width);

  return (
    <View style={styles.container}>
      {Platform.OS === 'web' ? (
        <View style={styles.webSlideHost}>{renderSlide(STEPS[currentIndex])}</View>
      ) : (
        <FlatList
          ref={flatListRef}
          data={STEPS}
          renderItem={renderItem}
          keyExtractor={(item) => item.key}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          scrollEventThrottle={32}
          getItemLayout={(_, index) => ({ length: width, offset: width * index, index })}
          onMomentumScrollEnd={(e) => {
            const index = Math.round(e.nativeEvent.contentOffset.x / width);
            setCurrentIndex(index);
          }}
        />
      )}

      {/* Dots */}
      <View style={styles.dotsContainer}>
        {STEPS.map((step, index) => (
          <View key={step.key} style={[styles.dot, index === currentIndex && styles.dotActive]} />
        ))}
      </View>

      {/* Buttons */}
      <View style={styles.buttons}>
        <Pressable
          testID="onboarding-skip-button"
          onPress={onComplete}
          style={[styles.skipButton, { minHeight: minTouchSize }]}
          accessibilityRole="button"
          accessibilityLabel={t('onboarding.skip')}
        >
          <Text style={styles.skipText}>{t('onboarding.skip')}</Text>
        </Pressable>
        <Pressable
          testID="onboarding-next-button"
          onPress={handleNext}
          style={[styles.nextButton, { minHeight: minTouchSize }]}
          accessibilityRole="button"
          accessibilityLabel={isLast ? t('onboarding.start') : t('onboarding.next')}
        >
          <Text style={styles.nextText}>{isLast ? t('onboarding.start') : t('onboarding.next')}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
    paddingBottom: 48,
  },
  webSlideHost: {
    flex: 1,
  },
  slide: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  iconContainer: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.brand,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
  },
  icon: {
    fontSize: 32,
    fontWeight: '700',
    color: colors.surface,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: colors.textPrimary,
    textAlign: 'center',
    marginBottom: 16,
  },
  description: {
    fontSize: 16,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 24,
  },
  dotsContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 32,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.border,
  },
  dotActive: {
    backgroundColor: colors.brand,
    width: 24,
  },
  buttons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
  },
  skipButton: {
    paddingVertical: 14,
    paddingHorizontal: 24,
    justifyContent: 'center',
  },
  skipText: {
    fontSize: 15,
    color: colors.textTertiary,
  },
  nextButton: {
    backgroundColor: colors.brand,
    paddingVertical: 14,
    paddingHorizontal: 32,
    borderRadius: 8,
    justifyContent: 'center',
  },
  nextText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.textInverse,
  },
});
