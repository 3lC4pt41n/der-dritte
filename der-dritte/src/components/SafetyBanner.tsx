// ============================================================
// DER DRITTE – Safety Banner Component
// Wird angezeigt wenn Gefaehrdung erkannt wird
// ============================================================

import React from 'react';
import { View, Text, StyleSheet, Linking, TouchableOpacity } from 'react-native';

interface Props {
  message: string;
  onDismiss?: () => void;
}

export default function SafetyBanner({ message, onDismiss }: Props) {
  return (
    <View style={styles.container}>
      <Text style={styles.text}>{message}</Text>

      <View style={styles.links}>
        <TouchableOpacity
          onPress={() => Linking.openURL('tel:08001110111')}
          style={styles.link}
        >
          <Text style={styles.linkText}>Telefonseelsorge anrufen</Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => Linking.openURL('tel:116006')}
          style={styles.link}
        >
          <Text style={styles.linkText}>Hilfetelefon Gewalt</Text>
        </TouchableOpacity>
      </View>

      {onDismiss && (
        <TouchableOpacity onPress={onDismiss} style={styles.dismiss}>
          <Text style={styles.dismissText}>Verstanden</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#FFF8F0',
    borderWidth: 1,
    borderColor: '#D4A574',
    borderRadius: 12,
    padding: 16,
    margin: 16,
  },
  text: {
    fontSize: 14,
    lineHeight: 20,
    color: '#2D2D2D',
    marginBottom: 12,
  },
  links: {
    gap: 8,
    marginBottom: 12,
  },
  link: {
    backgroundColor: '#D4A574',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  linkText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 14,
  },
  dismiss: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  dismissText: {
    color: '#9B9B9B',
    fontSize: 13,
  },
});
