// ============================================================
// DER DRITTE – App Navigation
// ============================================================

import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, View, StyleSheet } from 'react-native';
import { NavigationContainer, type NavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { type Session } from '@supabase/supabase-js';
import { useTranslation } from 'react-i18next';
import * as Linking from 'expo-linking';

import { supabase } from '../lib/supabase';
import type { RootStackParamList } from '../types';

import AuthScreen from '../screens/AuthScreen';
import HomeScreen from '../screens/HomeScreen';
import RoomSetupScreen from '../screens/RoomSetupScreen';
import JoinRoomScreen from '../screens/JoinRoomScreen';
import RoomOverviewScreen from '../screens/RoomOverviewScreen';
import PrivateRoomScreen from '../screens/PrivateRoomScreen';
import SharedRoomScreen from '../screens/SharedRoomScreen';
import PaywallScreen from '../screens/PaywallScreen';
import PasswordResetScreen from '../screens/PasswordResetScreen';
import LegalScreen from '../screens/LegalScreen';
import LegalWebViewScreen from '../screens/LegalWebViewScreen';
import SettingsScreen from '../screens/SettingsScreen';
import LanguagePickerScreen from '../screens/LanguagePickerScreen';
import EssenceTimelineScreen from '../screens/EssenceTimelineScreen';

const Stack = createNativeStackNavigator<RootStackParamList>();

const HEADER_STYLE = {
  backgroundColor: '#FAFAF8',
  elevation: 0,
  shadowOpacity: 0,
  borderBottomWidth: 1,
  borderBottomColor: '#E8E5E0',
};

const HEADER_TINT = '#2D2D2D';

// Deep linking configuration for Supabase auth callbacks
const linking = {
  prefixes: [Linking.createURL('/'), 'derdritte://'],
  config: {
    screens: {
      Auth: 'auth-callback',
      PasswordReset: 'reset-password',
    },
  },
};

export default function AppNavigator() {
  const { t } = useTranslation();
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const navigationRef = useRef<NavigationContainerRef<RootStackParamList>>(null);

  useEffect(() => {
    // Initial session check
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setLoading(false);
    });

    // Listen for auth changes — including PASSWORD_RECOVERY
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      setSession(session);

      if (event === 'PASSWORD_RECOVERY') {
        // Navigate to password reset screen after a short delay
        // to ensure the navigator is ready
        setTimeout(() => {
          navigationRef.current?.navigate('PasswordReset');
        }, 100);
      }
    });

    // Handle incoming deep links for Supabase auth (recovery, magic links, etc.)
    const handleDeepLink = async (event: { url: string }) => {
      const url = event.url;
      if (url) {
        // Supabase JS client handles the token exchange automatically
        // when the URL contains auth parameters
        await supabase.auth.getSession();
      }
    };

    const linkSubscription = Linking.addEventListener('url', handleDeepLink);

    return () => {
      subscription.unsubscribe();
      linkSubscription.remove();
    };
  }, []);

  if (loading) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color="#6B8F71" />
      </View>
    );
  }

  return (
    <NavigationContainer ref={navigationRef} linking={linking}>
      <Stack.Navigator
        screenOptions={{
          headerStyle: HEADER_STYLE,
          headerTintColor: HEADER_TINT,
          headerTitleStyle: { fontWeight: '500' },
          contentStyle: { backgroundColor: '#FAFAF8' },
          headerBackTitle: t('common.back'),
        }}
      >
        {session ? (
          <>
            <Stack.Screen name="Home" component={HomeScreen} options={{ title: t('nav.home'), headerShown: false }} />
            <Stack.Screen name="Paywall" component={PaywallScreen} options={{ title: t('nav.paywall') }} />
            <Stack.Screen name="LanguagePicker" options={{ title: t('nav.language') }}>
              {({ navigation }) => <LanguagePickerScreen onLanguageSelected={() => navigation.goBack()} />}
            </Stack.Screen>
            <Stack.Screen name="RoomSetup" component={RoomSetupScreen} options={{ title: t('nav.newRoom') }} />
            <Stack.Screen name="JoinRoom" component={JoinRoomScreen} options={{ title: t('nav.joinRoom') }} />
            <Stack.Screen name="RoomOverview" component={RoomOverviewScreen} options={{ title: t('nav.room') }} />
            <Stack.Screen name="PrivateRoom" component={PrivateRoomScreen} options={{ title: t('nav.privateRoom') }} />
            <Stack.Screen name="SharedRoom" component={SharedRoomScreen} options={{ title: t('nav.sharedRoom') }} />
            <Stack.Screen name="EssenceTimeline" component={EssenceTimelineScreen} options={{ title: t('nav.essenceTimeline') }} />
            <Stack.Screen name="Settings" component={SettingsScreen} options={{ title: t('nav.settings') }} />
            <Stack.Screen name="PasswordReset" component={PasswordResetScreen} options={{ title: t('nav.passwordReset') }} />
          </>
        ) : (
          <Stack.Screen name="Auth" component={AuthScreen} options={{ headerShown: false }} />
        )}
        <Stack.Screen name="Legal" component={LegalScreen} options={{ title: t('nav.legal') }} />
        <Stack.Screen
          name="LegalWebView"
          component={LegalWebViewScreen}
          options={({ route }) => ({ title: (route.params as { title?: string })?.title ?? t('nav.legal') })}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FAFAF8',
  },
});
