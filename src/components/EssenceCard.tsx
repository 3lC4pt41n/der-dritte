// ============================================================
// DER DRITTE – Essence Card Component
// Zeigt destillierte Essenzen in einer ruhigen Darstellung
// ============================================================

import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import type { Essence, EssenceKind } from '../types';

interface Props {
  essence: Essence;
}

const KIND_LABELS: Record<EssenceKind, string> = {
  needs: 'Beduerfnisse',
  summary: 'Zusammenfassung',
  hot_topics: 'Aktuelle Themen',
  agreements: 'Gemeinsamkeiten',
  bridge: 'Bruecke',
};

export default function EssenceCard({ essence }: Props) {
  return (
    <View style={styles.card}>
      <Text style={styles.label}>{KIND_LABELS[essence.kind]}</Text>
      <Text style={styles.content}>{essence.content}</Text>
      <Text style={styles.version}>Version {essence.version}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#F0EDE8',
    borderRadius: 12,
    padding: 14,
    marginVertical: 6,
    marginHorizontal: 16,
  },
  label: {
    fontSize: 11,
    fontWeight: '600',
    color: '#6B8F71',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  content: {
    fontSize: 14,
    lineHeight: 20,
    color: '#2D2D2D',
  },
  version: {
    fontSize: 10,
    color: '#9B9B9B',
    marginTop: 8,
    textAlign: 'right',
  },
});
