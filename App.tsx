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
import { supabase, supabaseRuntimeConfig, syncProfileFromAuthMetadata, syncProfileLanguage } from './src/lib/supabase';
import AppNavigator from './src/navigation/AppNavigator';
import LanguagePickerScreen from './src/screens/LanguagePickerScreen';
import OnboardingScreen from './src/screens/OnboardingScreen';
import { PostHogProvider } from 'posthog-react-native';
import { initSentry, setSentryUser, clearSentryUser, Sentry } from './src/lib/sentry';
import { initAnalytics, identify as identifyUser, resetAnalytics, track, getPostHogClient } from './src/lib/analytics';
import { hashEmailForAnalytics } from './src/lib/identityHash';

const ONBOARDING_KEY = '@derdritte/onboarding_completed';

// Initialize Sentry and Analytics as early as possible
initSentry();
initAnalytics();

async function buildAnalyticsIdentityTraits(email?: string | null): Promise<{ email_hash: string }> {
  if (!email) return { email_hash: '' };

  try {
    return { email_hash: await hashEmailForAnalytics(email) };
  } catch (error) {
    console.error('Analytics email hash error:', error);
    return { email_hash: '' };
  }
}

function App() {
  const { t } = useTranslation();
  const [languageSelected, setLanguageSelected] = useState<boolean | null>(null);
  const [onboardingDone, setOnboardingDone] = useState<boolean | null>(null);
  const layoutDirection = getLayoutDirection(i18n.resolvedLanguage ?? i18n.language);
  const isGerman = (i18n.resolvedLanguage ?? i18n.language).toLowerCase().startsWith('de');

  useEffect(() => {
    let cancelled = false;
    let analyticsIdentifyRun = 0;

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

    if (!supabaseRuntimeConfig.authConfigured) {
      return () => {
        cancelled = true;
      };
    }

    // Init RevenueCat for current session (if any)
    const initCurrentSession = async () => {
      try {
        const storedLanguage = await bootstrapPromise;
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (session?.user) {
          const identifyRun = ++analyticsIdentifyRun;
          setSentryUser(session.user.id, session.user.email);
          const traits = await buildAnalyticsIdentityTraits(session.user.email);
          if (!cancelled && identifyRun === analyticsIdentifyRun) {
            identifyUser(session.user.id, traits);
          }
          await initPurchases(session.user.id);
          await syncProfileFromAuthMetadata(session.user);
          if (storedLanguage) {
            await syncProfileLanguage(storedLanguage);
          }
        }
      } catch (err) {
        console.error('RevenueCat init error:', err);
      }
    };
    initCurrentSession();

    const handlePostAuthSessionWork = async (session: Awaited<ReturnType<typeof supabase.auth.getSession>>['data']['session']) => {
      const storedLanguage = await bootstrapPromise;

      if (cancelled) {
        return;
      }

      if (!session?.user) {
        await resetPurchasesUser();
        return;
      }

      try {
        await initPurchases(session.user.id);
        await syncProfileFromAuthMetadata(session.user);
        if (storedLanguage) {
          await syncProfileLanguage(storedLanguage);
        }
      } catch (error) {
        console.error('Post-auth init error:', error);
      }
    };

    // Listen for auth changes to init later if not logged in yet
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session?.user) {
        analyticsIdentifyRun += 1;
        clearSentryUser();
        resetAnalytics();
      } else {
        // Keep the auth callback synchronous. Supabase documents async callbacks
        // with nested Supabase calls as a deadlock risk on the shared client.
        const identifyRun = ++analyticsIdentifyRun;
        setSentryUser(session.user.id, session.user.email);
        void buildAnalyticsIdentityTraits(session.user.email)
          .then((traits) => {
            if (!cancelled && identifyRun === analyticsIdentifyRun) {
              identifyUser(session.user.id, traits);
            }
          })
          .catch((error) => {
            console.error('Analytics identify error:', error);
          });
      }

      setTimeout(() => {
        void handlePostAuthSessionWork(session);
      }, 0);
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

  if (!supabaseRuntimeConfig.authConfigured) {
    return (
      <>
        <StatusBar style="dark" />
        <View style={[styles.appShell, { direction: layoutDirection }]}>
          <View style={styles.configErrorContainer}>
            <Text style={styles.configErrorTitle}>{isGerman ? 'App-Konfiguration fehlt' : 'App configuration missing'}</Text>
            <Text style={styles.configErrorText}>
              {isGerman
                ? 'Die Auth-Konfiguration ist unvollständig. Bitte setze die öffentlichen Supabase-Variablen, bevor die App gestartet wird.'
                : 'The auth configuration is incomplete. Please set the public Supabase variables before starting the app.'}
            </Text>
            <Text style={styles.configErrorKeys}>{supabaseRuntimeConfig.missingKeys.join('\n')}</Text>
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
  configErrorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FAFAF8',
    paddingHorizontal: 24,
    gap: 14,
  },
  configErrorTitle: {
    fontSize: 28,
    fontWeight: '600',
    color: '#2D2D2D',
    textAlign: 'center',
  },
  configErrorText: {
    fontSize: 15,
    lineHeight: 22,
    color: '#5F5A54',
    textAlign: 'center',
    maxWidth: 460,
  },
  configErrorKeys: {
    fontSize: 13,
    lineHeight: 20,
    fontWeight: '600',
    color: '#C85A54',
    textAlign: 'center',
  },
});
