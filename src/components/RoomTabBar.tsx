// ============================================================
// DER DRITTE – Room Tab Bar
// ============================================================
// Simple two-tab bar for switching between Chat and Essences
// inside the private and shared room screens.

import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, spacing, typo, radii } from '../theme';

export type RoomTab = 'chat' | 'essences';

interface RoomTabBarProps {
  activeTab: RoomTab;
  onTabChange: (tab: RoomTab) => void;
}

export default function RoomTabBar({ activeTab, onTabChange }: RoomTabBarProps) {
  const { t } = useTranslation();

  return (
    <View style={styles.container}>
      <TouchableOpacity
        style={[styles.tab, activeTab === 'chat' && styles.activeTab]}
        onPress={() => onTabChange('chat')}
        accessibilityRole="tab"
        accessibilityState={{ selected: activeTab === 'chat' }}
        accessibilityLabel={t('roomTabs.chat')}
      >
        <Text style={[styles.tabText, activeTab === 'chat' && styles.activeTabText]}>
          {t('roomTabs.chat')}
        </Text>
      </TouchableOpacity>
      <TouchableOpacity
        style={[styles.tab, activeTab === 'essences' && styles.activeTab]}
        onPress={() => onTabChange('essences')}
        accessibilityRole="tab"
        accessibilityState={{ selected: activeTab === 'essences' }}
        accessibilityLabel={t('roomTabs.essences')}
      >
        <Text style={[styles.tabText, activeTab === 'essences' && styles.activeTabText]}>
          {t('roomTabs.essences')}
        </Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.md,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  activeTab: {
    borderBottomColor: colors.brand,
  },
  tabText: {
    ...typo.bodyMedium,
    color: colors.textTertiary,
  },
  activeTabText: {
    color: colors.brand,
    fontWeight: '600',
  },
});
