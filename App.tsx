// ============================================================
// DER DRITTE
// Ein gemeinsamer digitaler Freund zur Verständigung
// ============================================================

import React, { useState, useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import './src/i18n';
import { getStoredLanguage } from './src/i18n';
import AppNavigator from './src/navigation/AppNavigator';
import LanguagePickerScreen from './src/screens/LanguagePickerScreen';

export default function App() {
  const [languageSelected, setLanguageSelected] = useState<boolean | null>(null);

  useEffect(() => {
    checkLanguage();
  }, []);

  const checkLanguage = async () => {
    const stored = await getStoredLanguage();
    setLanguageSelected(stored !== null);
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
