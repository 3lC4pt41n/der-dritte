// ============================================================
// DER DRITTE
// Ein gemeinsamer digitaler Freund zur Verständigung
// ============================================================

import React, { useState, useEffect, useRef } from 'react';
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
    return null; // Loading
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