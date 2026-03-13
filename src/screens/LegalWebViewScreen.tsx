// ============================================================
// DER DRITTE – Legal WebView Screen
// In-App-Anzeige von Legal-Seiten (Privacy, Terms, Impressum)
// ============================================================

import React from 'react';
import { View, StyleSheet, ActivityIndicator } from 'react-native';
import { WebView } from 'react-native-webview';
import { useRoute, type RouteProp } from '@react-navigation/native';
import type { RootStackParamList } from '../types';

type LegalWebViewRouteProp = RouteProp<RootStackParamList, 'LegalWebView'>;

const LegalWebViewScreen = () => {
  const route = useRoute<LegalWebViewRouteProp>();
  const { url } = route.params;

  return (
    <View style={styles.container}>
      <WebView
        source={{ uri: url }}
        style={styles.webview}
        startInLoadingState
        renderLoading={() => (
          <View style={styles.loading}>
            <ActivityIndicator size="large" color="#6B8F71" />
          </View>
        )}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FAFAF8',
  },
  webview: {
    flex: 1,
  },
  loading: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FAFAF8',
  },
});

export default LegalWebViewScreen;
