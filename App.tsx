// ============================================================
// DER DRITTE
// Ein gemeinsamer digitaler Freund zur Verständigung
// ============================================================

import React, { useState, useEffect, useRef } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import './src/i18n';
import { getStoredLanguage } from './src/i18n';
import { initPurchases } from './src/lib/purchases';
import { supabase } from './src/lib/supabase';
import AppNavigator from './src/navigation/AppNavigator';
import LanguagePickerScreen from './src/screens/LanguagePickerScreen';

export default function App() {
  const [languageSelected, setLanguageSelected] = useState<boolean | null>(null);
  const purchasesInitialized = useRef(false);

  useEffect(() => {
    checkLanguage();
    initRevenueCat();
  }, []);

  const checkLanguage = async () => {
    const stored = await getStoredLanguage();
    setLanguageSelected(stored !== null);
  };

  const initRevenueCat = async () => {
    if (purchasesInitialized.current) return;
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) {
        await initPurchases(session.user.id);
        purchasesInitialized.current = true;
      }
      // Listen for auth changes to init later if not logged in yet
      supabase.auth.onAuthStateChange(async (_event, session) => {
        if (session?.user && !purchasesInitialized.current) {
          await initPurchases(session.user.id);
          purchasesInitialized.current = true;
        }
      });
    } catch (err) {
      console.error('RevenueCat init error:', err);
    }
  };

  if (languageSelected === null) {
    return (
      <>
        <StatusBar style="dark" />
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingTitle}>Der Dritte</Text>
          <ActivityIndicator size="large" color="#6B8F71" />
          <Text style={styles.loadingText}>Loading...</Text>
        </View>
      </>
    );
  }

  if (!languageSelected) {
    return (
      <>
        <StatusBar style="dark" />
        <LanguagePickerScreen onLanguageSelected={() => setLanguageSelected(true)} />
      </>
    );
  }

  return (
    <>
      <StatusBar style="dark" />
      <AppNavigator />
    </>
  );
}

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
});
