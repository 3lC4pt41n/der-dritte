// ============================================================
// DER DRITTE
// Ein gemeinsamer digitaler Freund zur Verständigung
// ============================================================

import React, { useState, useEffect } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTranslation } from 'react-i18next';
import i18n, { getLayoutDirection, getStoredLanguage } from './src/i18n';
import { initPurchases, resetPurchasesUser } from './src/lib/purchases';
import { supabase, syncProfileLanguage } from './src/lib/supabase';
import AppNavigator from './src/navigation/AppNavigator';
import LanguagePickerScreen from './src/screens/LanguagePickerScreen';
import OnboardingScreen from './src/screens/OnboardingScreen';
import { PostHogProvider } from 'posthog-react-native';
import { initSentry, setSentryUser, clearSentryUser, Sentry } from './src/lib/sentry';
import { initAnalytics, identify as identifyUser, resetAnalytics, track, getPostHogClient } from './src/lib/analytics';

const ONBOARDING_KEY = '@derdritte/onboarding_completed';

// Initialize Sentry and Analytics as early as possible
initSentry();
initAnalytics();

function App() {
  const { t } = useTranslation();
  const [languageSelected, setLanguageSelected] = useState<boolean | null>(null);
  const [onboardingDone, setOnboardingDone] = useState<boolean | null>(null);
  const layoutDirection = getLayoutDirection(i18n.resolvedLanguage ?? i18n.language);

  useEffect(() => {
    let cancelled = false;

    const bootstrapPromise = (async () => {
      const [storedLanguage, onboardingState] = await Promise.all([getStoredLanguage(), AsyncStorage.getItem(ONBOARDING_KEY)]);

      if (storedLanguage) {
        await i18n.changeLanguage(storedLanguage);
      }

      if (!cancelled) {
        setLanguageSelected(storedLanguage !== null);
        setOnboardingDone(onboardingState === 'true');
      }

      return storedLanguage;
    })();

    // Init RevenueCat for current session (if any)
    const initCurrentSession = async () => {
      try {
        const storedLanguage = await bootstrapPromise;
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (session?.user) {
          setSentryUser(session.user.id, session.user.email);
          identifyUser(session.user.id, { email: session.user.email ?? '' });
          await initPurchases(session.user.id);
          if (storedLanguage) {
            await syncProfileLanguage(storedLanguage);
          }
        }
      } catch (err) {
        console.error('RevenueCat init error:', err);
      }
    };
    initCurrentSession();

    // Listen for auth changes to init later if not logged in yet
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, session) => {
      const storedLanguage = await bootstrapPromise;

      if (!session?.user) {
        clearSentryUser();
        resetAnalytics();
        await resetPurchasesUser();
        return;
      }
      // Set Sentry + Analytics user context
      setSentryUser(session.user.id, session.user.email);
      identifyUser(session.user.id, { email: session.user.email ?? '' });
      try {
        await initPurchases(session.user.id);
        if (storedLanguage) {
          await syncProfileLanguage(storedLanguage);
        }
      } catch (error) {
        console.error('Post-auth init error:', error);
      }
    });

    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, []);

  const completeOnboarding = async () => {
    await AsyncStorage.setItem(ONBOARDING_KEY, 'true');
    track('onboarding_completed');
    setOnboardingDone(true);
  };

  if (languageSelected === null || onboardingDone === null) {
    return (
      <>
        <StatusBar style="dark" />
        <View style={[styles.appShell, { direction: layoutDirection }]}>
          <View style={styles.loadingContainer}>
            <Text style={styles.loadingTitle}>{t('common.derDritte')}</Text>
            <ActivityIndicator size="large" color="#6B8F71" />
            <Text style={styles.loadingText}>{t('common.loading')}</Text>
          </View>
        </View>
      </>
    );
  }

  if (!languageSelected) {
    return (
      <>
        <StatusBar style="dark" />
        <View style={[styles.appShell, { direction: layoutDirection }]}>
          <LanguagePickerScreen onLanguageSelected={() => setLanguageSelected(true)} />
        </View>
      </>
    );
  }

  if (!onboardingDone) {
    return (
      <>
        <StatusBar style="dark" />
        <View style={[styles.appShell, { direction: layoutDirection }]}>
          <OnboardingScreen onComplete={completeOnboarding} />
        </View>
      </>
    );
  }

  const posthogClient = getPostHogClient();

  return (
    <>
      <StatusBar style="dark" />
      <View style={[styles.appShell, { direction: layoutDirection }]}>
        {posthogClient ? (
          <PostHogProvider client={posthogClient}>
            <AppNavigator />
          </PostHogProvider>
        ) : (
          <AppNavigator />
        )}
      </View>
    </>
  );
}

// Wrap with Sentry for automatic error boundary and performance tracking
export default Sentry.wrap(App);

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FAFAF8',
    paddingHorizontal: 24,
    gap: 12,
  },
  loadingTitle: {
    fontSize: 32,
    fontWeight: '600',
    color: '#2D2D2D',
    letterSpacing: 0.5,
  },
  loadingText: {
    fontSize: 14,
    color: '#8B8B8B',
  },
  appShell: {
    flex: 1,
  },
});
